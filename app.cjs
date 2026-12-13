/**
 * HelioHost / Plesk / Passenger entry point  ->  set "Application startup file" to  app.cjs
 *
 * Passenger loads its startup file with require(), which fails for ES modules.
 * This tiny CommonJS file checks the Node version, then loads the real (ESM) server.
 */
const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(
    `Reading Together needs Node 22.13 or newer (built-in SQLite). This server runs ${process.versions.node}. ` +
      'Pick Node 22 or 24 in Plesk > Node.js, then restart the app.'
  )
  process.exit(1)
}

import('./server/index.js').catch((err) => {
  console.error('Failed to start Reading Together:', err)
  process.exit(1)
})
