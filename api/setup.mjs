/* إعداد قاعدة التعليقات مرة واحدة: مجموعة بمخطط صارم + فهارس + TTL لعدّادات الحد.
   التشغيل: MONGODB_URI="..." node api/setup.mjs
   لا يطبع السلسلة ولا أي سر. */

import { MongoClient } from 'mongodb';

const URI = process.env.MONGODB_URI || '';
const DBNAME = process.env.MONGODB_DB || 'masr_comments';
if (!URI) { console.error('MONGODB_URI مطلوب'); process.exit(1); }

const client = new MongoClient(URI, { serverSelectionTimeoutMS: 8000 });
await client.connect();
const db = client.db(DBNAME);

const exists = await db.listCollections({ name: 'comments' }).toArray();
if (!exists.length) {
  await db.createCollection('comments', {
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['slug', 'name', 'body', 'createdAt', 'iph'],
        properties: {
          slug: { bsonType: 'string', maxLength: 16 },
          name: { bsonType: 'string', maxLength: 40 },
          body: { bsonType: 'string', maxLength: 1200, minLength: 2 },
          createdAt: { bsonType: 'date' },
          iph: { bsonType: 'string', maxLength: 20 },
          ua: { bsonType: 'string', maxLength: 120 },
          hidden: { bsonType: 'bool' }
        }
      }
    },
    validationLevel: 'strict',
    validationAction: 'error'
  });
  console.log('created collection comments with schema validation');
} else {
  console.log('collection comments already exists');
}

await db.collection('comments').createIndex({ slug: 1, createdAt: -1 });
await db.collection('comments').createIndex({ iph: 1, createdAt: -1 });

if (!(await db.listCollections({ name: 'rate' }).toArray()).length) {
  await db.createCollection('rate');
  console.log('created collection rate');
}
await db.collection('rate').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

console.log('indexes ready in', DBNAME);
await client.close();
