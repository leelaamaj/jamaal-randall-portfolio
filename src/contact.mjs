import {contacts} from './projects.ts'

// Keep the contact portable across address books, with vCard 3.0 and CRLF lines.
export const vcard = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'N:Randall;Jamaal;;;',
  'FN:Jamaal Randall',
  'TITLE:AI Creative Technologist',
  'ADR:;;;Los Angeles;CA;;',
  'EMAIL;TYPE=INTERNET:' + contacts.email,
  'URL:https://jamaalrandall.com/',
  'URL:' + contacts.linkedin,
  'URL:' + contacts.github,
  'END:VCARD',
  ''
].join('\r\n')
