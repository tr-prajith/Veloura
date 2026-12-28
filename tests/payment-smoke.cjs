/* Offline payment contract tests with mocked Razorpay REST responses. NOT a live gateway test. */
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),crypto=require('crypto');
const ts=require('typescript'),Module=require('module'),root=path.resolve(__dirname,'..');
const orig=Module._resolveFilename;Module._resolveFilename=function(request,parent,...args){if(request.startsWith('@/'))request=path.join(root,'src',request.slice(2));return orig.call(this,request,parent,...args)};
require.extensions['.ts']=function(m,f){m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f)};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'veloura-payment-test-'));fs.mkdirSync(path.join(tmp,'data'));fs.copyFileSync(path.join(root,'data/database.json'),path.join(tmp,'data/database.json'));process.chdir(tmp);
process.env.RAZORPAY_KEY_ID='rzp_test_example';process.env.RAZORPAY_KEY_SECRET='test_secret';process.env.RAZORPAY_WEBHOOK_SECRET='webhook_secret';delete process.env.DATABASE_URL;
const {restaurantService}=require('../src/server/services/restaurantService.ts');const {createOrderForReservation,confirmPayment,verifyWebhook,refundReservationPayment}=require('../src/server/payment.ts');const {updateDatabase}=require('../src/server/repositories/jsonRepository.ts');
let nextOrder=1,refunds=0;const amounts=new Map();
global.fetch=async(url,options)=>{
 const u=String(url);const body=options?.body?JSON.parse(options.body):{};
 if(u.endsWith('/orders')){const id=`order_test${nextOrder++}`;amounts.set(id,body.amount);return {ok:true,json:async()=>({id,amount:body.amount})}}
 if(u.includes('/refund')){refunds++;return {ok:true,json:async()=>({id:`rfnd_test${refunds}`})}}
 const m=u.match(/\/payments\/(pay_\w+)/);if(m){const order=m[1]==='pay_test1'?'order_test1':'order_test2';return {ok:true,json:async()=>({id:m[1],order_id:order,status:'captured',amount:amounts.get(order),currency:'INR'})}}
 throw new Error(`Unexpected mocked URL ${u}`);
};
(async()=>{
 const date=new Date(Date.now()+4*86400000).toISOString().slice(0,10);
 await restaurantService.saveSettings({is24Hours:true,minimumNoticeMinutes:0,paymentRequired:true,preorderEnabled:false});
 const payload={guest:'Payment Test',email:'pay@example.com',phone:'9999999999',date,time:'18:00',guests:2,tableId:'t01'};
 const r=await restaurantService.createReservation(payload);const order=await createOrderForReservation(r.id);assert.equal(order.orderId,'order_test1');assert.equal(order.amount,30000);
 const signature=crypto.createHmac('sha256','test_secret').update(`${order.orderId}|pay_test1`).digest('hex');
 await assert.rejects(confirmPayment(order.orderId,'pay_test1','bad-signature'),/signature/);
 const paid=await confirmPayment(order.orderId,'pay_test1',signature);assert.equal(paid.paymentStatus,'Paid');
 assert.equal((await confirmPayment(order.orderId,'pay_test1',signature)).paymentStatus,'Paid');
 const cancelled=await restaurantService.changeReservationStatus(r.id,'Cancelled');await refundReservationPayment(cancelled);
 assert.equal((await restaurantService.snapshot()).reservations.find(x=>x.id===r.id).paymentStatus,'RefundPending');assert.equal(refunds,1);
 const refundPayload=JSON.stringify({event:'refund.processed',payload:{refund:{entity:{payment_id:'pay_test1',amount:30000}}}});
 const webhookSignature=crypto.createHmac('sha256','webhook_secret').update(refundPayload).digest('hex');
 await verifyWebhook(refundPayload,webhookSignature);
 assert.equal((await restaurantService.snapshot()).reservations.find(x=>x.id===r.id).paymentStatus,'Refunded');
 const second=await restaurantService.createReservation({...payload,tableId:'t02'});await createOrderForReservation(second.id);
 await updateDatabase(db=>{db.reservations.find(x=>x.id===second.id).paymentExpiresAt=new Date(Date.now()-1000).toISOString()});
 await restaurantService.snapshot();
 const late=await confirmPayment('order_test2','pay_test2');assert.equal(late.paymentStatus,'RefundPending');assert.equal(refunds,2);
 console.log('PASS: mocked Razorpay order, amount, invalid signature rejection, capture, idempotent verification, cancellation refund, refund webhook, expired-hold late-capture refund');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{process.chdir(root);fs.rmSync(tmp,{recursive:true,force:true})});
