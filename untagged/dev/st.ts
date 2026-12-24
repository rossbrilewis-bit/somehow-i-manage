import { stunts, mash } from '../test/trials'; for (const id of process.argv.slice(2)) console.log(id, 'bot', stunts(id, 4).join(' '), '| mash', mash(id, 5).join(' '));
