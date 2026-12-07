(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartGraphic=api;})(globalThis,()=>{
'use strict';
function draw(canvas,asset,progress=0){
 const ctx=canvas.getContext('2d');ctx.setTransform(canvas.width/asset.width,0,0,canvas.height/asset.height,0,0);ctx.clearRect(0,0,asset.width,asset.height);
 if(asset.background!=='transparent'){ctx.fillStyle=asset.background;ctx.fillRect(0,0,asset.width,asset.height);}
 const phase=progress*Math.PI*2,wave=Math.sin(phase);
 for(const e of asset.elements){ctx.save();ctx.translate(e.x+e.w/2,e.y+e.h/2);ctx.globalAlpha=e.opacity;ctx.rotate(e.rotation*Math.PI/180);
 if(e.motion==='float')ctx.translate(0,wave*e.h*.16);if(e.motion==='slide')ctx.translate(wave*e.w*.22,0);
 if(e.motion==='pulse'){const s=1+.12*wave;ctx.scale(s,s);}if(e.motion==='rotate')ctx.rotate(phase);if(e.motion==='fade')ctx.globalAlpha*=.65+.35*Math.cos(phase);
 ctx.translate(-e.w/2,-e.h/2);ctx.fillStyle=e.fill;ctx.strokeStyle=e.stroke;ctx.lineWidth=e.strokeWidth;ctx.lineCap='round';ctx.lineJoin='round';
 if(e.kind==='text'){ctx.font='600 '+e.fontSize+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';if(e.fill!=='transparent')ctx.fillText(e.text,e.w/2,e.h/2,e.w);if(e.strokeWidth&&e.stroke!=='transparent')ctx.strokeText(e.text,e.w/2,e.h/2,e.w);}
 else{ctx.beginPath();if(e.kind==='rect')ctx.roundRect(0,0,e.w,e.h,Math.min(e.radius,e.w/2,e.h/2));else if(e.kind==='ellipse')ctx.ellipse(e.w/2,e.h/2,e.w/2,e.h/2,0,0,Math.PI*2);else if(e.kind==='line'){ctx.moveTo(0,0);ctx.lineTo(e.w,e.h);}else if(e.kind==='polygon'){e.points.forEach((p,i)=>i?ctx.lineTo(p[0]*e.w,p[1]*e.h):ctx.moveTo(p[0]*e.w,p[1]*e.h));ctx.closePath();}
 if(e.kind!=='line'&&e.fill!=='transparent')ctx.fill();if(e.strokeWidth&&e.stroke!=='transparent')ctx.stroke();}
 ctx.restore();}
}
// Fixed 256-color palette and bounded literal LZW packets. Clear before dictionary growth.
function encodeGif(width,height,frames,delay=12){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>384||height>384||!frames.length||frames.length>48||frames.some(f=>f.length!==width*height*4))throw Error('Quadros GIF inválidos.');
 const parts=[],bytes=(...b)=>parts.push(Uint8Array.from(b)),word=n=>[n&255,n>>8&255];
 bytes(71,73,70,56,57,97,...word(width),...word(height),247,0,0);
 const palette=new Uint8Array(768);for(let i=0;i<256;i++){palette[i*3]=Math.round((i>>5)*255/7);palette[i*3+1]=Math.round((i>>2&7)*255/7);palette[i*3+2]=Math.round((i&3)*255/3);}palette.set([0,0,0],3);parts.push(palette);
 bytes(33,255,11,...Array.from('NETSCAPE2.0',x=>x.charCodeAt(0)),3,1,0,0,0);
 for(const frame of frames){
 bytes(33,249,4,9,...word(delay),0,0,44,0,0,0,0,...word(width),...word(height),0,8);
 let value=0,bits=0,block=[],count=0;function emit(n){value|=n<<bits;bits+=9;while(bits>=8){block.push(value&255);value>>>=8;bits-=8;if(block.length===255){bytes(255,...block);block=[];}}}
 emit(256);for(let i=0;i<frame.length;i+=4){if(count===200){emit(256);count=0;}const index=(frame[i]&224)|((frame[i+1]&224)>>3)|(frame[i+2]>>6);emit(frame[i+3]<128?0:index||1);count++;}emit(257);if(bits)block.push(value&255);if(block.length)bytes(block.length,...block);bytes(0);
 }bytes(59);const length=parts.reduce((n,p)=>n+p.length,0),result=new Uint8Array(length);let off=0;for(const p of parts){result.set(p,off);off+=p.length;}return result;
}
return {draw,encodeGif};
});
