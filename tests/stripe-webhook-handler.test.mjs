// The deployed handler source executes here; Stripe and database adapters are mocked.
import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{runInNewContext}from'node:vm';import{createHmac,webcrypto}from'node:crypto';import ts from'typescript';
const source=readFileSync(new URL('../supabase/functions/stripe-webhook/index.ts',import.meta.url),'utf8'),compiled=ts.transpileModule(source.replace(/^import .*;?$/gm,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const secret='fixture-signing-secret',ws='11111111-1111-4111-8111-111111111111';let handler,claim='claimed',provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws,plan_key:'revenue_recovery'},cancel_at_period_end:false},customerBody={id:'cus_Fixture',metadata:{}},fetchStatus=200;const calls=[];
const db={rpc:async(name,args)=>{calls.push({name,args});return{data:name==='claim_stripe_webhook_event'?claim:true}},from(){return{select(){return this},eq(){return this},maybeSingle:async()=>({data:null})}}};
const envOverrides={STRIPE_WEBHOOK_SECRET:secret,STRIPE_SECRET_KEY:'sk_test_fixture',SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',STRIPE_PRICE_ID_SINGLE_SHOP_MONTHLY:'price_SingleShop199',STRIPE_PRICE_ID_FOUNDING_10_ANNUAL:'price_Founding999',STRIPE_PRICE_ID_BOOKKEEPING_PARTNER:'price_Partner499',STRIPE_PRICE_ID_DEEP_RECOVERY_SPRINT:'price_Sprint1500',STRIPE_PRICE_ID_PILOT_249:'price_1UknbqIS04s94hSMQqDrPO4q'};
runInNewContext(compiled,{Deno:{env:{get:k=>envOverrides[k]},serve:fn=>handler=fn},createClient:()=>db,Response,Request,TextEncoder,AbortSignal,crypto:webcrypto,console:{error(){},warn(){}},fetch:async url=>{const href=String(url);if(href.includes('/customers/'))return new Response(JSON.stringify(customerBody),{status:200});return new Response(JSON.stringify(provider),{status:fetchStatus})}});
const base={id:'evt_Fixture',type:'customer.subscription.updated',created:123,livemode:false,data:{object:{id:'sub_Fixture',customer:'cus_Fixture',metadata:{workspace_id:ws}}}};
async function send(event=base,opts={}){const body=JSON.stringify(event),t=Math.floor(Date.now()/1000)+(opts.offset||0),signature=opts.bad?'invalid':createHmac('sha256',secret).update(t+'.'+body).digest('hex');return handler(new Request('https://example.invalid',{method:'POST',headers:{'Stripe-Signature':'t='+t+',v1='+signature},body}));}
assert.equal((await send(base,{bad:true})).status,400);assert.equal(calls.length,0);assert.equal((await send(base,{offset:-600})).status,400);assert.equal((await send({...base,livemode:true})).status,400);
claim='processed';assert.equal((await(await send()).json()).duplicate,true);claim='busy';assert.equal((await send()).status,503);claim='claimed';assert.equal((await send()).status,200);assert.equal(calls.at(-1).name,'apply_stripe_subscription_event');assert.equal(calls.at(-1).args.p_status,'active');
provider={...provider,id:'sub_Wrong'};assert.equal((await send()).status,500);assert.equal(calls.at(-1).name,'finish_stripe_webhook_event');assert.match(calls.at(-1).args.p_error,/identifier mismatch/);
provider={...provider,id:'sub_Fixture',metadata:{workspace_id:'22222222-2222-4222-8222-222222222222'}};assert.equal((await send()).status,500);
provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws,plan_key:'revenue_recovery'}};
assert.equal((await send({...base,type:'invoice.payment_failed',data:{object:{subscription:'sub_Fixture',customer:'cus_Fixture',metadata:{workspace_id:ws}}}})).status,200);assert.equal(calls.at(-1).args.p_status,'active','delayed invoice failure uses current provider state');
fetchStatus=404;provider={error:{message:'Not found'}};
const deleted404=await send({...base,type:'customer.subscription.deleted',data:{object:{...base.data.object,metadata:{workspace_id:ws,plan_key:'revenue_recovery'},items:{data:[{price:{id:'price_SingleShop199'}}]}}}});
assert.equal(deleted404.status,200);assert.equal(calls.at(-1).args.p_status,'canceled');
fetchStatus=200;provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws,plan_key:'revenue_recovery'},cancel_at_period_end:false,items:{data:[{current_period_start:1700000000,current_period_end:1702592000}]},current_period_start:1600000000,current_period_end:1600003600};
assert.equal((await send({...base,id:'evt_PeriodItems'})).status,200);
assert.equal(calls.at(-1).args.p_period_start,'2023-11-14T22:13:20.000Z');
assert.equal(calls.at(-1).args.p_period_end,'2023-12-14T22:13:20.000Z');
provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws,plan_key:'revenue_recovery'},cancel_at_period_end:false,current_period_start:1700000000,current_period_end:1702592000};
assert.equal((await send({...base,id:'evt_PeriodFallback'})).status,200);
assert.equal(calls.at(-1).args.p_period_start,'2023-11-14T22:13:20.000Z');
assert.equal(calls.at(-1).args.p_period_end,'2023-12-14T22:13:20.000Z');
provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws,plan_key:'revenue_recovery'},cancel_at_period_end:false,items:{data:[{current_period_start:1700000000,current_period_end:1702592000}]}};
const paid=await send({...base,id:'evt_InvoicePaid',type:'invoice.paid',data:{object:{id:'in_Paid',customer:'cus_Fixture',parent:{subscription_details:{subscription:'sub_Fixture',metadata:{workspace_id:ws}}}}}});
assert.equal(paid.status,200);assert.equal(calls.at(-1).name,'apply_stripe_subscription_event');assert.equal(calls.at(-1).args.p_workspace_id,ws);assert.equal(calls.at(-1).args.p_period_end,'2023-12-14T22:13:20.000Z');
provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{},items:{data:[{price:{id:'price_SingleShop199'},current_period_start:1700000000,current_period_end:1702592000}]},cancel_at_period_end:false};customerBody={id:'cus_Fixture',metadata:{workspace_id:ws}};
const succeeded=await send({...base,id:'evt_InvoiceCustomer',type:'invoice.payment_succeeded',data:{object:{id:'in_Customer',customer:'cus_Fixture',parent:{subscription_details:{subscription:'sub_Fixture'}}}}});
assert.equal(succeeded.status,200);assert.equal(calls.at(-1).name,'apply_stripe_subscription_event');assert.equal(calls.at(-1).args.p_workspace_id,ws);
provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{},cancel_at_period_end:false};customerBody={id:'cus_Fixture',metadata:{}};
const early=await send({...base,id:'evt_InvoiceEarly',type:'invoice.paid',data:{object:{id:'in_Early',customer:'cus_Fixture',parent:{subscription_details:{subscription:'sub_Fixture'}}}}});
assert.equal(early.status,200);assert.equal((await early.json()).skipped,true);assert.equal(calls.at(-1).name,'finish_stripe_webhook_event');assert.equal(calls.at(-1).args.p_error,null);
assert.equal(calls.some(call=>call.name==='apply_stripe_subscription_event'&&call.args.p_event_id==='evt_InvoiceEarly'),false);

// Unhandled event types & unmapped Payment Link checkouts & 404 invoice retries return 200 OK cleanly
const unhandled=await send({...base,id:'evt_Unhandled',type:'customer.created',data:{object:{id:'cus_New'}}});
assert.equal(unhandled.status,200);assert.equal((await unhandled.json()).received,true);
const unmappedCheckout=await send({...base,id:'evt_UnmappedCheckout',type:'checkout.session.completed',data:{object:{id:'cs_Unmapped',mode:'subscription',subscription:'sub_Fixture',customer:'cus_Fixture',metadata:{}}}});
assert.equal(unmappedCheckout.status,200);assert.equal((await unmappedCheckout.json()).reason,'unmapped_workspace');
fetchStatus=404;provider={error:{message:'No such subscription'}};
const lateInvoice404=await send({...base,id:'evt_LateInvoice404',type:'invoice.paid',data:{object:{id:'in_Late',customer:'cus_Fixture',parent:{subscription_details:{subscription:'sub_Fixture',metadata:{workspace_id:ws}}}}}});
assert.equal(lateInvoice404.status,200);assert.equal((await lateInvoice404.json()).reason,'subscription_deleted_404');

// All 4 Loose Ends OS tiers resolved via price IDs (never hardcoded secrets)
fetchStatus=200;
for (const [priceId,expectedTier,expectedDbKey] of [
  ['price_SingleShop199','single_shop_monthly','revenue_recovery'],
  ['price_1URCPvIS04s94hSMFJ9azsC8','single_shop_monthly','revenue_recovery'],
  ['price_Founding999','founding_10_annual','scale'],
  ['price_Partner499','bookkeeping_partner_monthly','growth'],
]){
  provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws},items:{data:[{price:{id:priceId},current_period_start:1700000000,current_period_end:1702592000}]},cancel_at_period_end:false};
  const tierRes=await send({...base,id:'evt_Tier_'+priceId,type:'checkout.session.completed',data:{object:{id:'cs_'+priceId,mode:'subscription',subscription:'sub_Fixture',customer:'cus_Fixture',client_reference_id:ws,metadata:{}}}});
  assert.equal(tierRes.status,200);
  assert.equal((await tierRes.json()).tier,expectedTier);
  assert.equal(calls.at(-1).name,'apply_stripe_subscription_event');
  assert.equal(calls.at(-1).args.p_plan_key,expectedDbKey);
}
const sprintRes=await send({...base,id:'evt_Sprint1500',type:'checkout.session.completed',data:{object:{id:'cs_Sprint',mode:'payment',payment_status:'paid',amount_total:150000,line_items:{data:[{price:{id:'price_Sprint1500'}}]},metadata:{}}}});
assert.equal(sprintRes.status,200);
assert.equal((await sprintRes.json()).tier,'deep_recovery_sprint');

const pilotRes=await send({...base,id:'evt_Pilot249',type:'checkout.session.completed',data:{object:{id:'cs_Pilot',mode:'payment',payment_status:'paid',amount_total:24900,line_items:{data:[{price:{id:'price_1UknbqIS04s94hSMQqDrPO4q'}}]},metadata:{}}}});
assert.equal(pilotRes.status,200);
assert.equal((await pilotRes.json()).tier,'pilot_249');

provider={id:'sub_Fixture',customer:'cus_Fixture',status:'active',metadata:{workspace_id:ws},items:{data:[{price:{id:'price_Unknown'},current_period_start:1700000000,current_period_end:1702592000}]},cancel_at_period_end:false};
const unknownPrice=await send({...base,id:'evt_UnknownPrice',type:'checkout.session.completed',data:{object:{id:'cs_Unknown',mode:'subscription',subscription:'sub_Fixture',customer:'cus_Fixture',client_reference_id:ws,metadata:{}}}});
assert.equal(unknownPrice.status,500);
assert.equal(calls.at(-1).name,'finish_stripe_webhook_event');
assert.match(calls.at(-1).args.p_error,/Unmapped Stripe price/);

console.log('Stripe handler regressions passed: real HMAC verification, expired/mode rejection, duplicate/busy claims, provider identity, stale invoice and deletion reconciliation, item period dates, early invoice skip, 200-OK unhandled/404/unmapped guards, 5 pricing tiers including the $249 pilot, and unknown-price fail-closed behavior. Adapters mocked; no provider charge.');
