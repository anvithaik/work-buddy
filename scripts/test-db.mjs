// Quick MongoDB Atlas connection test.
// Run from the project root:  npm run test:db
// It reads MONGODB_URL from the .env file (Node's --env-file flag).

import dns from 'node:dns';
import mongoose from 'mongoose';

// Workaround for a Windows + Node.js issue: Node may pick 127.0.0.1 as its
// DNS server, so the mongodb+srv:// lookup fails (querySrv ECONNREFUSED).
// If DNS_SERVERS is set in .env (e.g. 8.8.8.8,1.1.1.1), use those instead.
// Leave DNS_SERVERS unset on servers that don't have this problem (Render).
if (process.env.DNS_SERVERS) {
  const servers = process.env.DNS_SERVERS.split(',').map((s) => s.trim());
  dns.setServers(servers);
  console.log(`ℹ️  Using DNS servers: ${servers.join(', ')}`);
}

const url = process.env.MONGODB_URL;

if (!url) {
  console.error('❌ MONGODB_URL is missing. Add it to the .env file in the project root.');
  process.exit(1);
}

try {
  // Give up after 10 seconds instead of hanging forever.
  await mongoose.connect(url, { serverSelectionTimeoutMS: 10000 });

  // "ping" asks the server to reply — proves the connection really works.
  await mongoose.connection.db.admin().ping();

  console.log('✅ MongoDB connected!');
  console.log(`   Host:     ${mongoose.connection.host}`);
  console.log(`   Database: ${mongoose.connection.name}`);
  if (mongoose.connection.name === 'test') {
    console.log("⚠️  Database name is 'test'. Add /panikoottu after .net/ in your link.");
  }
} catch (err) {
  console.error('❌ MongoDB connection failed:', err.message);
  const msg = String(err.message);
  if (msg.includes('auth')) console.error('   Hint: username or password is wrong (Database Access).');
  else if (msg.includes('querySrv') || msg.includes('ENOTFOUND'))
    console.error('   Hint: DNS lookup failed — add DNS_SERVERS=8.8.8.8,1.1.1.1 to .env, check the link for typos, or your internet.');
  else console.error('   Hint: is your IP added in Network Access?');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
