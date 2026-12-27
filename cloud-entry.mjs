import {createClient} from '@neon/neon-js';
export const client=createClient({
 auth:{url:'https://ep-mute-glade-bsykr0qv.neonauth.c-7.ap-southeast-1.aws.neon.tech/neondb/auth'},
 dataApi:{url:'https://ep-mute-glade-bsykr0qv.apirest.c-7.ap-southeast-1.aws.neon.tech/neondb/rest/v1'}
});
