process.env.VERCEL = process.env.VERCEL || '1';
const appMod = require('../server/dist/app.js');
module.exports = appMod.default || appMod;
