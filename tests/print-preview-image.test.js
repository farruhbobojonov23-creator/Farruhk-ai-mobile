import test from 'node:test';
import assert from 'node:assert/strict';
import {previewImage} from '../print-preview-image.js';
const jpeg=Buffer.from('/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAMABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AJMAlBX/2Q==','base64');
const webp=Buffer.from('UklGRmAAAABXRUJQVlA4WAoAAAAQAAAADwAACwAAQUxQSAoAAAABB1DmiAhERP8DVlA4IDAAAADwAQCdASoQAAwAAUAmJaACdLoB+AAETAAA/t+AP/LPn8NnU5/9ej+ej+ej/OAAAAA=','base64');
const data=(type,body)=>'data:image/'+type+';base64,'+body.toString('base64');
test('Guest JPEG strips location/EXIF, comments and any trailing data',()=>{
 const header=Buffer.from([0xff,0xe1,0,8,0x53,0x45,0x43,0x52,0x45,0x54]);
 const source=Buffer.concat([jpeg.subarray(0,2),header,jpeg.subarray(2),Buffer.from('TRAILER')]);
 const image=previewImage(data('jpeg',source));
 assert.equal(image.type,'image/jpeg');
 assert.ok(!image.body.includes(Buffer.from('SECRET')));
 assert.ok(!image.body.includes(Buffer.from('TRAILER')));
 assert.deepEqual(image.body,previewImage(data('jpeg',jpeg)).body);
 assert.equal(previewImage(data('jpeg',jpeg.subarray(0,25))),null);
});
test('Guest WebP retains transparent pixels and discards EXIF and XMP chunks',()=>{
 const head=Buffer.alloc(8);head.write('EXIF');head.writeUInt32LE(6,4);
 const source=Buffer.concat([webp,head,Buffer.from('SECRET')]);
 source.writeUInt32LE(source.length-8,4);
 const image=previewImage(data('webp',source));
 assert.equal(image.type,'image/webp');
 assert.deepEqual(image.body,previewImage(data('webp',webp)).body);
 assert.equal(previewImage(data('jpeg',webp)),null);
 assert.equal(previewImage('data:image/svg+xml;base64,AAAA'),null);
});
