import { initBotId } from 'botid/client/core';

// BotID attaches challenge headers to these requests; the matching server
// code calls checkBotId(). Server actions POST to the page they're invoked
// from, so the booking lead action (app/book/actions.ts) is POST /book.
initBotId({
  protect: [{ path: '/book', method: 'POST' }],
});
