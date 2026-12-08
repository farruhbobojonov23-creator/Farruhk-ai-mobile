// FARUKH AI + FARUKH PRINT. 58×40 mm approved "variant 2 + icons variant 1".
// Shared black-only 203 dpi vector layout for SVG preview, PDF and Bluetooth.
// This module does not own products, dates or print permissions.
(()=>{
'use strict';
const SERIF="Georgia,'Times New Roman',serif";
const SANS="Arial,sans-serif";
const value=v=>String(v??'').trim();
const decimal=v=>value(v).replace('.',',');
const validUnit=u=>['г','кг','мл','л','шт'].includes(u)?u:'г';
const round=v=>Math.round(v*100)/100;
function text(g,text,x,y,{size=13,min=9,width=410,weight='700',family=SANS,align='left'}={}){
 const s=value(text);let sz=size;
 for(;sz>=min;sz-=.5){
  g.font=weight+' '+sz+'px '+family;
  if(g.measureText(s).width<=width)break;
 }
 g.font=weight+' '+Math.max(min,round(sz))+'px '+family;
 if(g.measureText(s).width>width)throw Error('Текст не помещается на этикетку: '+s.slice(0,32));
 g.textAlign=align;
 g.fillText(s,x,y);
}
function lines(g,content,maxWidth,maxLines,size,family=SANS,weight='500'){
 g.font=weight+' '+size+'px '+family;
 const words=value(content).split(/\s+/).filter(Boolean);
 const all=[];let row='';
 for(const word of words){
  const next=row?row+' '+word:word;
  if(g.measureText(next).width<=maxWidth){row=next;continue}
  if(row){all.push(row);row=''}
  if(g.measureText(word).width<=maxWidth){row=word;continue}
  for(const ch of word){
   if(row&&g.measureText(row+ch).width>maxWidth){all.push(row);row=ch}
   else row+=ch;
  }
 }
 if(row)all.push(row);
 if(all.length>maxLines)throw Error('Состав или название слишком длинные для этикетки 58×40 мм. Укороти текст в редакторе.');
 return all;
}
function line(g,x1,y1,x2,y2,width=1.3){
 g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
}
function box(g,x,y,w,h,r=0,width=1.2){
 g.lineWidth=width;
 if(r&&typeof g.roundRect==='function'){
  g.beginPath();g.roundRect(x,y,w,h,r);g.stroke();
 }else g.strokeRect(x,y,w,h);
}
function circle(g,x,y,r,w=1.4){
 g.lineWidth=w;
 if(typeof g.arc==='function'){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
 }else g.strokeRect(x-r,y-r,r*2,r*2);
}
function diamond(g,x,y,r=4){
 for(const [[a,b],[c,d]] of [
  [[x,y-r],[x+r,y]],[[x+r,y],[x,y+r]],[[x,y+r],[x-r,y]],[[x-r,y],[x,y-r]]
 ])line(g,a,b,c,d,1.3);
}
function leaf(g,x,y){
 // A fine central ornamental leaf and stem, like the approved visual.
 line(g,x,y+7,x,y-6,1.5);
 line(g,x,y+3,x-8,y-4,1.3);line(g,x-8,y-4,x-5,y+3,1.3);line(g,x-5,y+3,x,y+5,1.3);
 line(g,x,y+3,x+8,y-4,1.3);line(g,x+8,y-4,x+5,y+3,1.3);line(g,x+5,y+3,x,y+5,1.3);
 line(g,x,y-6,x-4,y,1.2);line(g,x,y-6,x+4,y,1.2);
}
function calendar(g,x,y){
 // 16×18 pixel crisp outline and two binding tabs.
 box(g,x,y+4,17,15,2.2,1.8);
 line(g,x,y+9,x+17,y+9,1.4);
 line(g,x+4,y+1,x+4,y+7,2.1);line(g,x+13,y+1,x+13,y+7,2.1);
}
function scale(g,x,y){
 // Classic small weight icon with handle and tapered body.
 circle(g,x+8,y+3,3,1.7);
 line(g,x+3,y+8,x+13,y+8,1.7);
 line(g,x+3,y+8,x,y+20,1.7);
 line(g,x,y+20,x+16,y+20,1.7);
 line(g,x+16,y+20,x+13,y+8,1.7);
}
function thermometer(g,x,y){
 // Universal thermo glyph: bulb with a marked stem, no tiny text.
 box(g,x+5,y,6,15,3,1.8);
 circle(g,x+8,y+18,5,1.8);
 line(g,x+8,y+8,x+8,y+21,2.4);
}
function hourglass(g,x,y){
 // Shelf-life pictogram, not the clock used for current time.
 // Four open triangles and two strong horizontal bars remain recognizable at 203 dpi.
 line(g,x+2,y+1.5,x+19,y+1.5,2.0);
 line(g,x+2,y+22,x+19,y+22,2.0);
 line(g,x+4,y+3.5,x+4,y+7,1.8);
 line(g,x+17,y+3.5,x+17,y+7,1.8);
 line(g,x+4,y+7,x+10.5,y+12,1.6);
 line(g,x+17,y+7,x+10.5,y+12,1.6);
 line(g,x+10.5,y+12,x+4,y+17.5,1.6);
 line(g,x+10.5,y+12,x+17,y+17.5,1.6);
 line(g,x+4,y+17.5,x+4,y+20,1.8);
 line(g,x+17,y+17.5,x+17,y+20,1.8);
 line(g,x+10.5,y+16,x+10.5,y+19.5,2.2);
}
// Mixed-weight wrap: once bold "Состав:" is drawn, ingredient text starts
// after its *measured* width. Never paint the label twice over itself.
function ingredientRows(g,ingredients,size,maxRows){
 const label='Состав:',left=21,right=442,gap=6;
 g.font='900 '+size+'px '+SERIF;
 const start=left+g.measureText(label).width+gap;
 g.font='500 '+size+'px '+SERIF;
 const words=value(ingredients).split(/\s+/).filter(Boolean);
 const rows=[];
 let row={x:start,text:''};
 for(const word of words){
  let remaining=word;
  while(remaining){
   const next=row.text?row.text+' '+remaining:remaining;
   if(g.measureText(next).width<=right-row.x){
    row.text=next;remaining='';continue;
   }
   if(row.text){rows.push(row);row={x:left,text:''};continue;}
   // Extremely long uninterrupted ingredient names must also be preserved.
   let length=1;
   while(length<remaining.length&&g.measureText(remaining.slice(0,length+1)).width<=right-row.x)length++;
   if(g.measureText(remaining.slice(0,length)).width>right-row.x)throw Error('Слишком длинное слово в составе.');
   row.text=remaining.slice(0,length);
   remaining=remaining.slice(length);
   rows.push(row);row={x:left,text:''};
  }
 }
 if(row.text)rows.push(row);
 if(rows.length>maxRows)throw Error('Состав слишком длинный для этикетки 58×40 мм. Укороти текст в редакторе.');
 return rows;
}
const VINTAGE='vintage-cloche-58x40';
const hasVintage=p=>p?.labelStyle===VINTAGE&&p.kind!=='prep';
function trail(g,points,w=1.2){
 g.lineWidth=w;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
}
function curve(a,b,c,d,steps=16){
 return Array.from({length:steps+1},(_,i)=>{const t=i/steps,u=1-t;
 return a.map((v,j)=>u*u*u*v+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j]);});
}
function insetFrame(g,x,y,w,h,r=7,thick=1.5){
 const X=x+w,Y=y+h;
 const points=[[x+r,y],[X-r,y],...curve([X-r,y],[X-r,y+r*.6],[X-r*.6,y+r],[X,y+r],8),
 [X,Y-r],...curve([X,Y-r],[X-r*.6,Y-r],[X-r,Y-r*.6],[X-r,Y],8),
 [x+r,Y],...curve([x+r,Y],[x+r,Y-r*.6],[x+r*.6,Y-r],[x,Y-r],8),
 [x,y+r],...curve([x,y+r],[x+r*.6,y+r],[x+r,y+r*.6],[x+r,y],8)];
 trail(g,points,thick);
}
function flourish(g,x,y,sx=1,sy=1){
 const draw=(pts,w)=>trail(g,pts.map(([a,b])=>[x+a*sx,y+b*sy]),w);
 const curl=curve([0,8],[9,3],[8,-14],[22,-11]).concat(curve([22,-11],[36,-8],[30,6],[24,2]),curve([24,2],[19,-1],[23,-6],[26,-3]));
 draw(curl,1.4);
 draw(curve([4,8],[12,8],[18,1],[26,11]).concat(curve([26,11],[14,19],[8,12],[4,8])),1.1);
 draw([[8,8],[22,11]],.8);
}
const CLOCHE_ENGRAVING='M 198.411 3.077 C 199.835 4.769, 201 6.569, 201 7.077 C 201 7.610, 209.247 8, 220.500 8 C 237.167 8, 240 7.782, 240 6.500 C 240 5.222, 237.322 5, 221.894 5 L 203.788 5 201.821 2.500 C 200.740 1.125, 198.947 -0, 197.839 -0 C 195.941 -0, 195.975 0.181, 198.411 3.077 M 117.036 4.932 C 116.467 5.995, 115.150 7.135, 114.109 7.466 C 110.778 8.523, 109.438 13.506, 111.614 16.744 C 116.466 23.966, 116.186 25.230, 109.250 27.423 C 108.013 27.815, 107 28.554, 107 29.067 C 107 29.580, 106.132 30, 105.071 30 C 104.011 30, 102.390 30.753, 101.470 31.673 C 100.550 32.593, 97.004 34.286, 93.591 35.434 C 74.565 41.837, 58.587 59.634, 54.818 78.620 C 53.464 85.440, 51.574 87.264, 45.102 88 C 39.695 88.615, 37.426 91.320, 40.441 93.559 C 41.509 94.351, 43.393 95, 44.629 95 C 46.146 95, 47.923 96.459, 50.100 99.489 C 55.973 107.668, 58.889 108.445, 85.179 108.844 C 104.813 109.142, 107.940 109.402, 108.470 110.783 C 109.594 113.710, 104.058 117.910, 97.244 119.300 C 90.015 120.774, 85.317 123.779, 86.287 126.307 C 86.880 127.852, 89.913 128, 120.969 128 C 153.933 128, 155 127.939, 155 126.068 C 155 123.358, 150.346 120.393, 144.823 119.584 C 138.668 118.683, 133.500 115.203, 133.500 111.960 L 133.500 109.500 156 108.969 C 182.021 108.355, 185.656 107.426, 190.705 100.095 C 192.674 97.237, 194.623 95.721, 197.301 94.966 C 204.216 93.018, 203.016 88.014, 195.628 87.983 C 191.067 87.964, 187 84.797, 187 81.266 C 187 78.246, 183.440 68.605, 179.810 61.795 C 173.532 50.016, 159.409 38.778, 146 34.890 C 143.525 34.173, 140.912 32.779, 140.193 31.793 C 139.475 30.807, 138.102 30, 137.143 30 C 136.184 30, 134.932 29.532, 134.360 28.960 C 133.788 28.388, 131.786 27.093, 129.910 26.082 C 126.043 23.997, 125.762 21.031, 129.089 17.436 C 132.122 14.159, 131.464 11.193, 126.750 6.884 C 122.098 2.632, 118.639 1.937, 117.036 4.932 M 114.575 9.918 C 112.029 12.730, 112.864 16.372, 116.092 16.540 C 119.221 16.702, 122.616 14.140, 123.962 10.601 C 124.932 8.049, 124.870 8, 120.630 8 C 117.642 8, 115.775 8.591, 114.575 9.918 M 114.195 13.500 C 114.215 15.150, 114.439 15.704, 114.693 14.731 C 114.947 13.758, 114.930 12.408, 114.656 11.731 C 114.382 11.054, 114.175 11.850, 114.195 13.500 M 116.500 21 C 116.840 21.550, 118.190 22, 119.500 22 C 120.810 22, 122.160 21.550, 122.500 21 C 122.869 20.404, 121.657 20, 119.500 20 C 117.343 20, 116.131 20.404, 116.500 21 M 116.145 25.517 L 113.790 28 118.942 28 L 124.093 28 122.297 25.531 C 120.036 22.426, 119.080 22.423, 116.145 25.517 M 109.750 29.579 C 109.338 29.994, 109.007 30.821, 109.015 31.417 C 109.024 32.013, 109.467 31.825, 110 31 C 110.646 30, 110.974 29.917, 110.985 30.750 C 111.004 32.293, 125.556 32.528, 126.500 31 C 126.879 30.387, 125.258 29.996, 122.309 29.989 C 119.664 29.983, 115.925 29.718, 114 29.401 C 112.075 29.084, 110.162 29.164, 109.750 29.579 M 103.478 33.035 C 102.403 34.776, 105.922 35.448, 118 35.811 C 127.932 36.109, 131.108 35.865, 133.462 34.627 C 135.484 33.562, 136.634 33.408, 137.087 34.141 C 137.541 34.875, 137.952 34.886, 138.391 34.176 C 139.438 32.482, 137.516 31.992, 133.899 33.029 C 129.716 34.229, 112.833 34.262, 107.745 33.080 C 105.679 32.601, 103.759 32.580, 103.478 33.035 M 93.327 38.398 C 76.177 44.772, 61.800 60.719, 57.875 77.722 C 55.774 86.825, 51.178 86.096, 109.734 85.947 C 158.199 85.824, 161.723 85.697, 165 83.950 C 166.925 82.924, 168.050 82.081, 167.500 82.077 C 166.950 82.074, 165.375 82.714, 164 83.500 C 162.625 84.286, 160.825 84.925, 160 84.920 C 159.175 84.916, 160.230 83.999, 162.344 82.884 C 164.459 81.768, 165.966 80.633, 165.694 80.360 C 165.422 80.088, 162.919 81.021, 160.133 82.433 C 153.127 85.983, 151.216 85.584, 158 81.988 C 168.290 76.532, 168.543 75.010, 158.328 80.016 C 145.835 86.138, 143.671 86.495, 154.500 80.646 C 172.869 70.727, 173.805 69.074, 156 78 C 140.570 85.735, 139.265 85.698, 153.750 77.937 C 168.630 69.964, 168.803 68.527, 153.982 76.009 C 143.431 81.335, 146.392 78.637, 157.743 72.581 C 169.525 66.296, 169.477 66.176, 157.250 71.340 C 146.943 75.692, 146.417 75.126, 156.500 70.532 C 164.021 67.104, 167.107 64.804, 160.456 67.583 C 158.507 68.397, 156.494 68.806, 155.984 68.490 C 155.474 68.175, 153.806 68.658, 152.278 69.564 L 149.500 71.211 152.428 68.855 C 154.039 67.560, 157.414 65.270, 159.928 63.767 C 166.771 59.677, 163.557 60.491, 155.059 65.002 C 150.966 67.174, 147.473 68.807, 147.297 68.630 C 147.120 68.454, 150.594 66.327, 155.016 63.905 C 167.133 57.266, 167.591 56.518, 156.500 61.482 C 145.947 66.206, 145.808 66.051, 155.500 60.367 C 162.108 56.492, 161.436 56.499, 152.750 60.395 C 144.467 64.111, 145.676 62.701, 154.750 58.062 C 163.581 53.547, 163.871 52.740, 155.279 56.588 C 146.799 60.387, 144.823 61.095, 145.426 60.120 C 145.723 59.639, 149.345 57.761, 153.473 55.946 C 163.034 51.745, 162.684 51.007, 153.021 54.991 C 143.868 58.766, 142.951 58.745, 150 54.924 C 155.379 52.009, 153.875 51.858, 147.096 54.633 C 145.225 55.399, 143.514 55.848, 143.296 55.630 C 143.078 55.411, 145.392 54.200, 148.437 52.938 C 155.510 50.006, 155.043 49.405, 147.664 51.944 C 144.549 53.015, 142 53.668, 142 53.394 C 142 53.120, 143.342 52.428, 144.981 51.857 C 147.246 51.067, 147.916 50.256, 147.769 48.484 C 147.582 46.225, 147.467 46.196, 144.166 47.575 C 138.926 49.765, 138.968 49.184, 144.250 46.434 C 146.863 45.074, 149 43.734, 149 43.455 C 149 43.177, 147.762 43.578, 146.250 44.348 C 141.552 46.738, 138.036 47.318, 142.250 45.008 C 147.374 42.199, 146.970 41.655, 141.500 44 C 136.508 46.140, 135.480 45.889, 139.750 43.572 C 141.262 42.751, 141.911 42.062, 141.191 42.040 C 140.471 42.018, 140.134 41.592, 140.442 41.093 C 140.751 40.595, 139.990 40.409, 138.751 40.680 C 137.144 41.032, 136.882 40.902, 137.835 40.225 C 139.838 38.802, 137.261 38.422, 123.500 38.112 C 116.900 37.963, 109.301 37.427, 106.614 36.921 C 100.321 35.735, 100.566 35.708, 93.327 38.398 M 144.027 38.345 C 155.624 42.561, 166.826 49.854, 165.357 52.231 C 164.967 52.863, 165.158 53.020, 165.821 52.611 C 168.764 50.792, 179.716 68.884, 182.249 79.750 C 183.295 84.237, 185 86.936, 185 84.105 C 185 81.610, 180.422 68.771, 177.652 63.500 C 171.174 51.171, 153.433 37.899, 141.500 36.456 C 138.026 36.036, 138.358 36.284, 144.027 38.345 M 90.124 42.058 C 78.867 47.692, 70.554 56.023, 65.138 67.100 C 60.529 76.526, 58.448 84, 60.435 84 C 61.107 84, 62.186 81.708, 62.832 78.906 C 66.219 64.236, 78.741 48.807, 93 41.737 C 97.125 39.692, 99.990 38.014, 99.366 38.009 C 98.742 38.004, 94.583 39.826, 90.124 42.058 M 143.559 49.532 C 142.491 50.339, 142.068 51, 142.618 51 C 143.168 51, 144.491 50.339, 145.559 49.532 C 146.626 48.724, 147.050 48.064, 146.500 48.064 C 145.950 48.064, 144.626 48.724, 143.559 49.532 M 150 49 C 149.175 49.533, 148.950 49.969, 149.500 49.969 C 150.050 49.969, 151.175 49.533, 152 49 C 152.825 48.467, 153.050 48.031, 152.500 48.031 C 151.950 48.031, 150.825 48.467, 150 49 M 37.712 52.012 C 30.904 57.367, 35.477 72.557, 46.168 80.097 C 49.451 82.413, 49.438 82.373, 45.252 77.337 C 35.541 65.656, 34.391 54, 42.950 54 C 46.454 54, 47.911 56.861, 45.358 58.727 C 42.804 60.595, 44.994 62.609, 47.893 61.057 C 49.403 60.249, 50 58.964, 50 56.522 C 50 50.489, 42.941 47.898, 37.712 52.012 M 192.174 52.314 C 190.978 53.587, 190 55.543, 190 56.659 C 190 59.327, 193.259 62.222, 195.355 61.417 C 197.412 60.628, 197.510 59, 195.500 59 C 193.420 59, 193.613 55.270, 195.750 54.170 C 199.611 52.185, 203 55.486, 203 61.231 C 203 66.170, 199.878 72.374, 194.687 77.750 C 192.430 80.088, 191.062 82, 191.647 82 C 193.413 82, 202.991 71.266, 204.547 67.543 C 206.968 61.748, 206.461 55.332, 203.354 52.452 C 199.903 49.254, 195.105 49.195, 192.174 52.314 M 25.518 58.971 C 24.600 60.456, 27.468 65.256, 30.653 67.564 C 35.709 71.230, 35.801 71.059, 32.308 64.482 C 29.090 58.422, 26.937 56.674, 25.518 58.971 M 71.142 63.413 C 66.525 71.031, 61.874 84, 63.759 84 C 64.198 84, 65.357 80.894, 66.335 77.097 C 67.313 73.300, 69.671 67.608, 71.574 64.447 C 73.477 61.287, 74.889 58.556, 74.712 58.378 C 74.534 58.201, 72.928 60.466, 71.142 63.413 M 210.557 60.223 C 209.701 61.445, 209 62.838, 209 63.318 C 209 63.798, 208.051 65.524, 206.891 67.153 C 203.719 71.607, 205.134 71.515, 210.345 66.927 C 213.469 64.178, 215 62.036, 215 60.415 C 215 57.357, 212.636 57.254, 210.557 60.223 M 159 66 C 157.075 67.054, 155.860 67.935, 156.300 67.958 C 157.359 68.014, 163 65.081, 163 64.474 C 163 63.820, 162.941 63.842, 159 66 M 15.275 67.940 C 5.396 70.381, -0.130 80.751, 4.984 87.253 C 10.330 94.049, 21.651 89.114, 18.182 81.500 C 16.413 77.618, 11 78.485, 11 82.649 C 11 82.916, 11.862 82.861, 12.916 82.527 C 15.128 81.824, 16.272 83.128, 15.411 85.372 C 14.490 87.771, 11.174 88.344, 8.467 86.570 C -0.668 80.585, 11.136 67.085, 23 69.950 C 26.276 70.741, 26.320 70.802, 23.684 70.898 C 19.959 71.033, 17 72.693, 17 74.649 C 17 75.902, 17.670 76.087, 20.250 75.549 C 28.880 73.748, 31.723 73.818, 35.864 75.930 C 40.985 78.543, 41.082 79.181, 36.250 78.479 C 31.662 77.812, 27.618 79.727, 27.180 82.775 C 26.759 85.713, 28.513 85.588, 32.288 82.411 C 34.613 80.455, 36.064 79.963, 38.232 80.396 C 39.993 80.749, 40.865 80.590, 40.491 79.985 C 39.408 78.233, 41.307 78.940, 43.686 81.174 C 44.958 82.370, 46 82.900, 46 82.351 C 46 80.694, 35.839 72.880, 30.500 70.431 C 24.473 67.666, 19.607 66.870, 15.275 67.940 M 214.895 68.354 C 210.341 69.603, 199.280 76.783, 195.595 80.881 C 192.685 84.118, 194.403 83.422, 200.230 79.003 C 206.495 74.253, 210.635 73.272, 217.261 74.970 C 220.463 75.791, 222.512 75.888, 223.150 75.250 C 224.781 73.619, 221.199 71.009, 217.179 70.900 L 213.500 70.799 217.364 69.892 C 224.732 68.161, 233.026 72.269, 234.568 78.414 C 236.107 84.545, 231.756 89.545, 227.066 87.035 C 224.471 85.646, 224.709 82.350, 227.372 82.813 C 229.808 83.238, 229.136 79.650, 226.690 79.179 C 224.104 78.681, 222 80.829, 222 83.967 C 222 92.042, 234.329 92.593, 236.955 84.637 C 237.954 81.609, 237.841 80.428, 236.191 76.700 C 232.873 69.198, 224.204 65.800, 214.895 68.354 M 67.136 79.168 C 67.061 80.086, 66.709 81.661, 66.353 82.668 C 65.853 84.082, 65.987 84.241, 66.937 83.365 C 67.615 82.741, 67.968 81.166, 67.721 79.865 C 67.474 78.564, 67.211 78.251, 67.136 79.168 M 202.250 79.031 C 199.162 80.272, 199.418 80.600, 203.473 80.600 C 205.674 80.600, 207.802 81.405, 209.287 82.800 C 211.970 85.320, 214 85.653, 214 83.573 C 214 79.757, 207.090 77.086, 202.250 79.031 M 167 85 C 166.175 85.533, 165.950 85.969, 166.500 85.969 C 167.050 85.969, 168.175 85.533, 169 85 C 169.825 84.467, 170.050 84.031, 169.500 84.031 C 168.950 84.031, 167.825 84.467, 167 85 M 53 88.231 C 53 89.903, 60.303 90.053, 119 89.582 C 178.953 89.101, 189.233 88.900, 188.552 88.218 C 187.857 87.524, 53 87.536, 53 88.231 M 42 90.953 C 42 91.508, 43.237 92.308, 44.750 92.731 C 48.341 93.735, 192.659 93.735, 196.250 92.731 C 201.845 91.166, 199.220 89.814, 192.250 90.670 C 183.704 91.721, 57.810 91.766, 48.750 90.722 C 44.363 90.217, 42 90.298, 42 90.953 M 51.078 96.750 C 53.816 100.373, 57.406 104, 58.254 104 C 58.738 104, 57.475 101.975, 55.446 99.500 C 52.012 95.309, 48.153 92.880, 51.078 96.750 M 55.075 96.750 C 57.775 100.328, 62.421 105, 63.280 105 C 64.180 105, 58.415 97.118, 56.526 95.765 C 54.617 94.399, 53.747 94.989, 55.075 96.750 M 60 95.653 C 60 97.479, 64.586 103.252, 67.047 104.524 C 71.235 106.690, 71.294 106.438, 67.736 101.603 C 64.886 97.731, 60 93.973, 60 95.653 M 186.540 99.750 C 182.969 104.116, 182.919 104.258, 185.914 101.500 C 188.782 98.860, 191.651 95, 190.747 95 C 190.569 95, 188.676 97.138, 186.540 99.750 M 66.952 97.910 C 68.780 101.326, 73.840 105.736, 76.517 106.248 L 79.133 106.748 76.696 104.124 C 75.356 102.681, 73.474 100.263, 72.514 98.750 C 70.396 95.410, 65.194 94.625, 66.952 97.910 M 75.173 99.568 C 77.347 103.254, 79.900 105.315, 83.690 106.444 C 85.660 107.031, 85.512 106.538, 82.226 101.548 C 79.261 97.046, 78.054 96, 75.820 96 L 73.067 96 75.173 99.568 M 82.438 98.881 C 84.360 102.598, 89.603 107, 92.107 107 C 94.028 107, 94.029 106.955, 92.173 104.250 C 91.136 102.737, 89.537 100.263, 88.620 98.750 C 87.397 96.731, 86.156 96, 83.951 96 C 80.965 96, 80.957 96.015, 82.438 98.881 M 90.016 96.750 C 90.068 99.111, 94.925 105.601, 97.253 106.420 C 101.097 107.772, 101.236 107.095, 98.326 101.214 C 96.110 96.738, 95.339 96, 92.873 96 C 91.293 96, 90.007 96.338, 90.016 96.750 M 99 97.486 C 99 101.714, 103.601 107, 107.281 107 C 108.451 107, 108.390 106.102, 106.922 101.750 C 105.350 97.086, 104.808 96.465, 102.076 96.187 C 99.783 95.953, 99 96.284, 99 97.486 M 107.653 96.753 C 106.945 97.897, 109.689 105.187, 111.184 106.135 C 114.800 108.428, 116.151 107.193, 115.434 102.250 C 115.055 99.638, 114.551 97.162, 114.314 96.750 C 113.751 95.773, 108.257 95.775, 107.653 96.753 M 117 99.809 C 117 108.060, 123.024 109.901, 124.123 101.987 C 124.903 96.378, 124.670 96, 120.441 96 C 117.122 96, 117 96.135, 117 99.809 M 126.575 97.186 C 126.350 97.909, 125.945 100.412, 125.677 102.750 C 125.225 106.697, 125.360 107, 127.572 107 C 130.353 107, 132.730 103.824, 133.185 99.500 C 133.472 96.768, 133.209 96.472, 130.243 96.186 C 128.200 95.989, 126.833 96.362, 126.575 97.186 M 136.200 97.200 C 135.540 97.860, 134.997 99.098, 134.994 99.950 C 134.990 100.802, 134.342 102.737, 133.553 104.250 C 132.216 106.813, 132.255 107, 134.125 107 C 137.541 107, 139.694 105.222, 141.380 101.009 C 142.271 98.782, 143 96.744, 143 96.480 C 143 95.462, 137.338 96.062, 136.200 97.200 M 145.352 97.240 C 141.672 103.193, 140.331 107, 141.914 107 C 145.337 107, 151 100.798, 151 97.050 C 151 95.577, 146.282 95.735, 145.352 97.240 M 153.635 97.851 C 152.736 98.845, 152 100.003, 152 100.424 C 152 100.846, 151.069 102.498, 149.932 104.096 C 147.646 107.306, 148.619 107.766, 152.953 105.524 C 155.279 104.322, 160 98.510, 160 96.850 C 160 95.546, 155.010 96.331, 153.635 97.851 M 159.066 101.646 L 154.876 107.248 157.688 106.550 C 160.956 105.739, 164.627 102.581, 166.511 98.961 C 167.736 96.608, 167.666 96.409, 165.544 96.233 C 163.825 96.091, 162.213 97.438, 159.066 101.646 M 168.402 99.684 C 166.862 101.783, 164.680 104.277, 163.551 105.228 C 161.007 107.371, 161.983 107.452, 166.686 105.487 C 168.677 104.655, 170.031 103.698, 169.693 103.360 C 169.356 103.023, 169.770 101.412, 170.614 99.780 C 172.890 95.377, 171.603 95.321, 168.402 99.684 M 175.409 99.750 C 173.854 101.813, 171.888 104.048, 171.041 104.718 C 169.904 105.617, 169.845 105.945, 170.816 105.968 C 172.887 106.018, 176.113 103.992, 175.512 103.019 C 175.212 102.535, 175.494 101.813, 176.138 101.415 C 176.919 100.932, 177.039 101.127, 176.500 102 C 174.764 104.809, 177.986 101.820, 180.036 98.720 L 182.165 95.500 179.588 98.500 C 176.930 101.593, 176.217 101.332, 178.035 97.934 C 179.687 94.847, 178.474 95.686, 175.409 99.750 M 172.807 98.750 C 170.899 100.972, 169.737 103, 170.373 103 C 170.643 103, 171.825 101.650, 173 100 C 175.330 96.728, 175.210 95.952, 172.807 98.750 M 180 101.857 C 175.750 106.152, 175.686 106.296, 178.845 104.453 C 181.968 102.630, 187.129 96.812, 185.318 97.155 C 184.868 97.240, 182.475 99.356, 180 101.857 M 115.280 109.736 C 117.909 109.943, 121.959 109.940, 124.280 109.731 C 126.601 109.521, 124.450 109.352, 119.500 109.355 C 114.550 109.358, 112.651 109.530, 115.280 109.736 M 110.604 113.819 C 110.173 115.094, 108.399 117.005, 106.661 118.065 C 104.030 119.669, 103.848 119.993, 105.576 119.996 C 108.279 120.001, 112.293 115.697, 111.783 113.339 C 111.440 111.749, 111.280 111.814, 110.604 113.819 M 114 113.156 C 114 113.791, 112.904 115.748, 111.564 117.505 L 109.128 120.698 111.639 120.218 C 114.846 119.605, 117.956 112, 115 112 C 114.450 112, 114 112.520, 114 113.156 M 117.611 114.414 C 117.280 115.734, 116.733 117.531, 116.397 118.407 C 115.957 119.554, 116.376 120, 117.893 120 C 119.627 120, 120 119.392, 120 116.559 C 120 112.433, 118.456 111.047, 117.611 114.414 M 121 116.495 C 121 119.897, 121.038 119.926, 125.394 119.839 C 127.810 119.790, 130.332 120.087, 130.997 120.498 C 131.663 120.910, 131.434 120.066, 130.489 118.623 C 128.603 115.745, 127.456 115.139, 128.362 117.500 C 129.310 119.971, 128.174 119.196, 126.529 116.250 L 124.994 113.500 125.475 116.500 L 125.956 119.500 124.798 116.788 C 123 112.574, 121 112.420, 121 116.495 M 131.377 116.365 C 131.689 118.492, 132.641 119.322, 135.215 119.715 C 136.405 119.897, 137.181 119.923, 136.939 119.773 C 136.698 119.623, 135.295 118.440, 133.823 117.144 C 131.819 115.381, 131.204 115.185, 131.377 116.365 M 106.311 122.748 C 114.457 122.916, 127.507 122.916, 135.311 122.747 C 143.115 122.579, 136.450 122.441, 120.500 122.441 C 104.550 122.442, 98.165 122.580, 106.311 122.748 M 89 125 C 89 126.328, 139.945 126.328, 142 125 C 142.989 124.361, 134.213 124.025, 116.250 124.015 C 98.740 124.005, 89 124.357, 89 125 M 150 125 C 150 125.550, 150.702 126, 151.559 126 C 152.416 126, 152.840 125.550, 152.500 125 C 152.160 124.450, 151.459 124, 150.941 124 C 150.423 124, 150 124.450, 150 125';
function cloche(g){
 if(typeof g.inkArtwork==='function'){g.inkArtwork(CLOCHE_ENGRAVING,35,115,.74);return;}
 if(typeof Path2D==='function'&&typeof g.save==='function'){
  g.save();g.translate(35,115);g.scale(.74,.74);g.fill(new Path2D(CLOCHE_ENGRAVING),'evenodd');g.restore();return;
 }
 const draw=(pts,w)=>trail(g,pts,w);
 const C=curve;
 // Vintage dome, fluted pedestal, and paired scrolls in a single ink.
 const top=C([75,179],[80,130],[145,130],[153,179]);
 draw(top,1.8);
 draw(C([80,178],[84,134],[143,134],[149,178]),.85);
 draw(C([75,179],[53,180],[62,185],[72,185]).concat([[155,185]],C([155,185],[170,184],[173,180],[153,179])),1.45);
 draw(C([72,186],[81,203],[146,203],[156,186]),1.15);
 for(let x=81;x<=148;x+=8)draw(C([x,187],[x-1,191],[x+2,196],[x+4,197],6),.85);
 draw(C([108,198],[107,206],[102,207],[98,208]).concat([[130,208]],C([130,208],[125,207],[120,206],[119,198])),1.18);
 box(g,96,208,36,3,1.1,1.1);
 circle(g,114,132,4.1,1.25);
 line(g,110,137,118,137,1.15);
 for(let i=0;i<9;i++){
  const y=147+i*3.4,x=134+i*1.75;
  draw(C([x-9,y+2],[x-4,y+2],[x,y+1],[x+2,y-1],5),.83);
 }
 flourish(g,72,169,-.68,.70);flourish(g,155,169,.68,.70);
}
function drawVintage(g,p,epoch,{formatDate,preview=false}={}){
 const known=k=>value(p[k])!==''&&Number.isFinite(Number(p[k]))&&Number(p[k])>=0;
 const hasDates=Number.isFinite(Number(epoch))&&epoch!==null&&Number(epoch)>0;
 if(!preview&&(!p.name||!value(p.composition)||!value(p.storage)||!Number.isSafeInteger(Number(p.hours))||Number(p.hours)<1||!['p','f','c','kcal','weight','tolerance'].every(known)||Number(p.weight)<=0||!hasDates))
  throw Error('Требуются название, состав, вес, КБЖУ, хранение, дата изготовления и подтверждённый срок.');
 const formatted=typeof formatDate==='function'?formatDate:ms=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms)).replace(',','');
 g.fillStyle='#fff';g.fillRect(0,0,464,320);g.fillStyle='#000';g.strokeStyle='#000';g.textBaseline='middle';
 box(g,5,5,454,310,0,2.85);insetFrame(g,12,12,440,296,13,2);
 const stamp=(s,x,y,o={})=>text(g,s,x,y,{size:12,min:9.5,weight:'900',...o});
 for(const y of [31,35]){line(g,28,y,168,y,1.6);line(g,296,y,436,y,1.6);}
 flourish(g,228,31,-1,1);flourish(g,236,31,1,1);
 diamond(g,232,31,3.6);
 let names=[];
 try{names=lines(g,value(p.name).toUpperCase(),409,2,27,SANS,'900');}
 catch{names=lines(g,value(p.name).toUpperCase(),409,2,19,SANS,'900');}
 names.forEach((n,i)=>stamp(n,232,names.length===1?59:49+20*i,{size:names.length===1?29:20,min:16,width:409,align:'center'}));
 for(const y of [87,91]){line(g,28,y,170,y,1.55);line(g,294,y,436,y,1.55);}
 insetFrame(g,174,78,116,22,6,1.5);
 const unit=validUnit(p.weightUnit);
 const basis=['мл','л'].includes(unit)?'100 МЛ':'100 Г';
 const amount=known('weight')?decimal(p.weight)+' '+unit+(known('tolerance')&&Number(p.tolerance)>0?' ±'+decimal(p.tolerance)+' '+unit:''):preview?'НЕТТО':'';
 stamp(amount,232,89,{size:13,min:10,width:102,align:'center'});
 let compact=false, cr,ar;
 const wrap=(width)=>{
  cr=lines(g,p.composition,width,7,10.2,SANS,'500');
  ar=lines(g,p.allergens,width,2,10.2,SANS,'500');
  if(cr.length+ar.length+(ar.length?1:0)>7)throw Error('Состав и аллергены не помещаются на этикетку 58 × 40 мм.');
 };
 try{wrap(211)}catch{compact=true;wrap(400)}
 const cx=compact?23:218,cw=compact?418:223;
 if(!compact)cloche(g);
 insetFrame(g,cx,111,cw,101,7,1.55);
 stamp('СОСТАВ:',cx+10,123,{size:11.8});
 g.font='500 10.2px '+SANS;g.textAlign='left';
 cr.forEach((row,i)=>g.fillText(row,cx+10,136+10.4*i));
 if(ar.length||(preview&&cr.length<6)){
  const y=ar.length?136+10.4*cr.length:198;
  stamp('АЛЛЕРГЕНЫ:',cx+10,y,{size:10.6});
  g.font='500 10.2px '+SANS;g.textAlign='left';
  ar.forEach((row,i)=>g.fillText(row,cx+10,y+10.4*(i+1)));
 }
 const w=244;
 [[217,26],[246,24],[273,24]].forEach(([y,h])=>box(g,23,y,w,h,0,1.5));
 stamp('КБЖУ НА '+basis,31,223,{size:9.5});
 const cells=[['Б','p'],['Ж','f'],['У','c'],['ККАЛ','kcal']];
 cells.forEach(([k,key],i)=>{if(i)line(g,23+i*61,229,23+i*61,242,.8);
 stamp(k+(known(key)?' '+decimal(p[key]):''),53.5+i*61,235,{size:10.5,min:9.5,width:58,align:'center'});});
 const storageRows=lines(g,p.storage,171,2,9.5,SANS,'500');
 stamp('ХРАНЕНИЕ:',29,258,{size:9.7,width:70});
 g.font='500 9.5px '+SANS;g.textAlign='left';
 storageRows.forEach((row,i)=>g.fillText(row,96,storageRows.length>1?253+10*i:258));
 stamp('СРОК ГОДНОСТИ:',29,285,{size:10.5,width:112});
 stamp(known('hours')&&Number(p.hours)>0?decimal(p.hours)+' ч':'',152,285,{size:13,width:107});
 insetFrame(g,274,217,167,80,8,1.65);
 stamp('ИЗГОТОВЛЕНО',357.5,229,{size:10.4,align:'center',width:148});
 stamp(hasDates?formatted(Number(epoch)):'',357.5,242,{size:12.7,min:10,width:148,align:'center'});
 line(g,285,251,430,251,.85);
 stamp('ГОДЕН ДО',357.5,261,{size:10.8,align:'center',width:148});
 stamp(hasDates&&known('hours')&&Number(p.hours)>0?formatted(Number(epoch)+Number(p.hours)*3600000):'',357.5,279,{size:13,min:10,width:148,align:'center'});
}
function draw(g,p,epoch,{formatDate,preview=false}={}){
 if(hasVintage(p))return drawVintage(g,p,epoch,{formatDate,preview});
 if(!g||!p||!Number.isFinite(Number(epoch)))throw Error('Нет данных для этикетки.');
 if(!p.name||!value(p.composition)||!value(p.storage)||!(Number(p.hours)>0)){
  throw Error('Требуются название, состав, хранение и подтверждённый срок.');
 }
 if([p.p,p.f,p.c,p.kcal,p.weight,p.tolerance].some(v=>!Number.isFinite(Number(v))))throw Error('Проверь КБЖУ и массу изделия.');
 const formatted=typeof formatDate==='function'?formatDate:ms=>new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms)).replace(',','');
 g.fillStyle='#fff';g.fillRect(0,0,464,320);g.fillStyle='#000';g.strokeStyle='#000';g.textBaseline='middle';

 // 1. Fine double premium border, only printable monochrome paths.
 box(g,4.5,4.5,455,311,8.5,2.0);
 box(g,9,9,446,302,6.2,1.0);

 // 2. Brand header & signature double rule.
 text(g,'СУШИ БЕРИ',20,27,{size:23,min:20,width:238,weight:'900'});
 text(g,/полуфабрикат/i.test(value(p.category))?'ПОЛУФАБРИКАТ':'ГОТОВАЯ ПРОДУКЦИЯ',442,26.5,{size:12.8,min:11.3,width:182,family:SERIF,weight:'700',align:'right'});
 for(const y of [45,48]){
  line(g,18,y,217,y,1.25);line(g,248,y,446,y,1.25);
 }
 leaf(g,233,45);

 // 3. Huge elegant serif name with a small rhombus rule.
 const heading=value(p.name).toUpperCase();
 const font=SERIF;
 g.font='900 31px '+font;
 if(g.measureText(heading).width<=407){
  text(g,heading,232,77,{size:31,min:18,width:410,weight:'900',family:font,align:'center'});
 }else{
  let parts;
  try{parts=lines(g,heading,408,2,21.5,font,'900')}
  catch{parts=lines(g,heading,408,2,18,font,'900')}
  parts.forEach((s,i)=>text(g,s,232,65+i*21.5,{size:21.5,min:15,width:408,weight:'900',family:font,align:'center'}));
 }
 for(const y of [103,106]){
  line(g,18,y,221,y,1.0);line(g,243,y,446,y,1.0);
 }
 diamond(g,232,104.5,4.3);

 // 4. Complete composition with no overlap in the "Состав:" prefix.
 // Word wrapping accounts for the *bold* label width on the first line.
 let arr,fs=12.15,step=13.9;
 try{arr=ingredientRows(g,p.composition,fs,4)}
 catch{fs=10.7;step=11.55;arr=ingredientRows(g,p.composition,fs,5)}
 const compositionY=117.5;
 g.font='900 '+fs+'px '+SERIF;g.textAlign='left';
 g.fillText('Состав:',21,compositionY);
 g.font='500 '+fs+'px '+SERIF;
 arr.forEach((row,i)=>g.fillText(row.text,row.x,compositionY+i*step));

 // 5. Balanced KBZhU table. The frame always finishes at a fixed baseline,
 // keeping dates and the lower band perfectly aligned for every recipe.
 const tableTop=arr.length<=2?155:arr.length===3?163:arr.length===4?171:177;
 const tableBottom=234.5,tableHeight=tableBottom-tableTop;
 box(g,16,tableTop,432,tableHeight,5.5,1.35);
 box(g,18.5,tableTop+2.5,427,tableHeight-5,4.5,.65);
 const compactTable=tableTop>=171;
 const separator=tableTop+(compactTable?20:24);
 text(g,['мл','л'].includes(validUnit(p.weightUnit))?'КБЖУ НА 100 МЛ':'КБЖУ НА 100 Г',232,tableTop+(compactTable?10.2:12.5),{family:SERIF,size:compactTable?13.1:14.1,min:12,weight:'900',width:415,align:'center'});
 line(g,18.5,separator,445.5,separator,1.05);
 const data=[['Б',decimal(p.p)],['Ж',decimal(p.f)],['У',decimal(p.c)],['ККАЛ',decimal(p.kcal)]];
 const cellHeight=tableBottom-separator;
 // Never let food-value captions touch the large numbers or the table frame.
 const keyY=compactTable?separator+8.5:separator+cellHeight*.30;
 const valueY=tableBottom-(compactTable?14:16);
 for(let i=0;i<4;i++){
  const cx=70+i*108;
  if(i)line(g,16+i*108,separator+1,16+i*108,tableBottom-2,1.05);
  text(g,data[i][0],cx,keyY,{family:SERIF,size:compactTable?11.2:12,min:10,weight:'700',width:96,align:'center'});
  text(g,data[i][1],cx,valueY,{family:SERIF,size:compactTable?18.2:19.7,min:12.8,weight:'900',width:100,align:'center'});
 }

 // 6. Raised data band with date icons on left and right.
 box(g,16,239,432,39,4.5,1.2);
 calendar(g,27,248.5);
 text(g,'ИЗГОТОВЛЕНО',50,251.0,{family:SERIF,size:10.2,min:9,width:161,weight:'700'});
 text(g,formatted(Number(epoch)),50,265.5,{family:SERIF,size:15.9,min:11,width:165,weight:'900'});
 line(g,232,244,232,274,1.05);diamond(g,232,259,2.6);
 calendar(g,244,248.5);
 text(g,'ГОДЕН ДО',268,251.0,{family:SERIF,size:10.2,min:9,width:159,weight:'700'});
 text(g,formatted(Number(epoch)+Number(p.hours)*3600000),268,265.5,{family:SERIF,size:15.9,min:11,width:170,weight:'900'});

 // 7. Short bottom info band with precise line pictograms.
 box(g,16,280.5,432,30.5,4.5,1.2);
 line(g,161,283,161,308.5,1.0);line(g,311,283,311,308.5,1.0);
 scale(g,24,285.5);
 const unit=validUnit(p.weightUnit);
 text(g,['мл','л'].includes(unit)?'ОБЪЁМ НЕТТО':unit==='шт'?'КОЛИЧЕСТВО':'ВЕС НЕТТО',50,288.8,{size:9.4,min:8.3,family:SERIF,weight:'700',width:102});
 const amount=decimal(p.weight)+' '+unit+(unit==='шт'&&Number(p.tolerance)===0?'':' ±'+decimal(p.tolerance)+' '+unit);
 text(g,amount,50,300.5,{size:14.3,min:10,family:SERIF,weight:'900',width:106});
 thermometer(g,174,285.5);
 text(g,'ХРАНИТЬ',198,288.8,{size:9.4,min:8.3,family:SERIF,weight:'700',width:105});
 text(g,p.storage,198,300.5,{size:13.9,min:10,family:SERIF,weight:'900',width:108});
 hourglass(g,320,283.5);
 text(g,'СРОК ГОДН.',350,288.8,{size:9.4,min:8.3,family:SERIF,weight:'700',width:88});
 text(g,p.hours+' ч',350,300.5,{size:14.3,min:10,family:SERIF,weight:'900',width:92});
}
window.FarukhPremiumReady={draw,hasVintage};
})();
