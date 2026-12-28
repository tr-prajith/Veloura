/* Run only against a dedicated DEMO database. Never against live restaurant data. */
const fs=require('fs');const path=require('path');
(async()=>{
 if(process.env.DEMO_MODE!=='true'||!process.env.DATABASE_URL||!String(process.env.DATABASE_NAME||'').includes('demo'))throw new Error('Refusing reset: DEMO_MODE=true, DATABASE_URL and a demo-named DATABASE_NAME are required.');
 const {MongoClient}=require('mongodb');const client=new MongoClient(process.env.DATABASE_URL);
 try{await client.connect();const db=client.db(process.env.DATABASE_NAME);
  const seed=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/database.json'),'utf8'));
  seed.reservations=[];seed.otpChallenges=[];
  await db.collection('restaurant_state').replaceOne({_id:'restaurant'},{_id:'restaurant',revision:0,data:seed},{upsert:true});
  await db.collection('rate_limits').deleteMany({});
  console.log('Demo restaurant data reset. Admin account preserved.');
 }finally{await client.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
