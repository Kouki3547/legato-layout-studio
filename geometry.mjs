export const norm=a=>((a%360)+360)%360;
export function corners(o){let t=o.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t),w=o.dimensions[0]/2,d=o.dimensions[1]/2;return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>[o.x+x*c-y*s,o.y+x*s+y*c]);}
export function overlap(a,b,tolerance=.002){for(const p of [a,b])for(let i=0;i<4;i++){let q=p[(i+1)%4],axis=[-(q[1]-p[i][1]),q[0]-p[i][0]],l=Math.hypot(...axis);axis=axis.map(v=>v/l);let aa=a.map(v=>v[0]*axis[0]+v[1]*axis[1]),bb=b.map(v=>v[0]*axis[0]+v[1]*axis[1]);if(Math.min(Math.max(...aa),Math.max(...bb))-Math.max(Math.min(...aa),Math.min(...bb))<=tolerance)return false;}return true;}
export function rect(x0,y0,x1,y1){return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];}
export function distance(a,b){if(overlap(a,b,0))return 0;let best=Infinity;for(const [p,q] of [[a,b],[b,a]])for(const v of p)for(let i=0;i<4;i++){let u=q[i],w=q[(i+1)%4],dx=w[0]-u[0],dy=w[1]-u[1],t=Math.max(0,Math.min(1,((v[0]-u[0])*dx+(v[1]-u[1])*dy)/(dx*dx+dy*dy)));best=Math.min(best,Math.hypot(v[0]-u[0]-t*dx,v[1]-u[1]-t*dy));}return best;}
// Older exports contain the original pieces only. New pieces keep their current/default positions.
export function validateLayout(data, ids, required=ids){
  const incompatible='This is not a compatible Legato layout file.';
  if(!data||data.format!=='legato-layout'||data.version!==1||!Array.isArray(data.objects)||data.objects.length>ids.length)throw Error(incompatible);
  const allowed=new Set(ids), seen=new Set();
  const poses=data.objects.map(o=>{
    if(!o||!allowed.has(o.id)||seen.has(o.id)||!['x','y','angle'].every(k=>Number.isFinite(o[k]))||Math.abs(o.x)>10||Math.abs(o.y)>10||Math.abs(o.angle)>36000)throw Error('The layout contains invalid positions or furniture.');
    seen.add(o.id);
    return {id:o.id,x:o.x,y:o.y,angle:norm(o.angle)};
  });
  if(!required.every(id=>seen.has(id)))throw Error(incompatible);
  return poses;
}
