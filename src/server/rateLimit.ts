type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function clientKey(req: Request, scope: string) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const real = req.headers.get("x-real-ip")?.trim();
  return `${scope}:${forwarded || real || "local"}`;
}

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

// MongoDB-backed limiter survives serverless cold starts and multiple replicas.
// Local development uses the in-memory limiter above.
let rateLimitIndexPromise:Promise<unknown>|undefined;
export async function rateLimitDistributed(key:string,limit:number,windowMs:number) {
  if(!process.env.DATABASE_URL) {
    if(process.env.NODE_ENV==="production")throw new Error("DATABASE_URL required for rate limiting.");
    return rateLimit(key,limit,windowMs);
  }
  const {mongoDatabase}=await import("@/server/repositories/jsonRepository");
  const db=await mongoDatabase();
  const collection=db.collection("rate_limits");
  if(!rateLimitIndexPromise)rateLimitIndexPromise=collection.createIndex({expiresAt:1},{expireAfterSeconds:0}).catch((e:unknown)=>{rateLimitIndexPromise=undefined;throw e});
  await rateLimitIndexPromise;
  const bucket=Math.floor(Date.now()/windowMs);
  const id=`${key}:${bucket}`;
  const expiresAt=new Date((bucket+1)*windowMs+60000);
  const doc=await collection.findOneAndUpdate({_id:id},{$inc:{count:1},$setOnInsert:{expiresAt}},{upsert:true,returnDocument:"after"});
  const current=doc?.value??doc;
  const allowed=Number(current?.count||0)<=limit;
  return {allowed,retryAfterSeconds:allowed?0:Math.max(1,Math.ceil(((bucket+1)*windowMs-Date.now())/1000))};
}
