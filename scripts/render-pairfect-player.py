# blender -b --python-exit-code 1 -P scripts/render-pairfect-player.py -- player-art [player|arm|vinyl]
import bpy as b,math as m,sys,random,os
from math import pi,sin,cos
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
a=sys.argv[sys.argv.index('--')+1:]
name=a[0]


scene=b.context.scene
scene.render.engine='CYCLES'
scene.render.threads_mode='FIXED';scene.render.threads=8
scene.cycles.use_denoising=True
scene.cycles.max_bounces=8
scene.cycles.transmission_bounces=6
scene.render.film_transparent=True
scene.render.resolution_percentage=100
scene.render.image_settings.color_mode='RGBA'
scene.world=b.data.worlds.new('Warm fill')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.68,.65,.63,1)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
def mat(label,c,r=.42,met=0,tx=0,grain=0,emit=0):
 o=b.data.materials.new(label);o.use_nodes=True
 t=o.node_tree;n=t.nodes.get('Principled BSDF');col=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1,)
 for k,v in [('Base Color',col),('Metallic',met),('Roughness',r),('Transmission Weight',tx),('Emission Color',col),('Emission Strength',emit)]:n.inputs[k].default_value=v
 if grain:
  noise=t.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=grain
  bump=t.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.022
  t.links.new(noise.outputs[0],bump.inputs['Height']);t.links.new(bump.outputs[0],n.inputs['Normal'])
 return o
iv=mat('Porcelain','FFF3DC',.31)
red=mat('Lacquer','CF244C',.21)
ink=mat('Espresso','38222D',.34)
metal=mat('Nickel','E6DCCC',.23,.85)
paper=mat('Cotton','FFF2DD',.79,grain=230)
def group(label,p=(0,0,0)):
 o=b.data.objects.new(label,None);scene.collection.objects.link(o);o.location=p;return o
root=group('Pairfect • '+name)
def finish(o,c,bev=0,parent=None):
 o.parent=parent or root
 if c:o.data.materials.append(c);o.name=c.name
 if bev:
  mod=o.modifiers.new('Milled radius','BEVEL');mod.width=bev;mod.segments=6;mod.harden_normals=True
  o.modifiers.new('Planar normals','WEIGHTED_NORMAL')
 return o
def box(x,y,z,w,d,h,c=iv,r=.05,parent=None):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=b.context.object
 for v in o.data.vertices:v.co=Vector((v.co.x*w,v.co.y*d,v.co.z*h))
 return finish(o,c,r,parent)
def cyl(x,y,z,r,h,c=iv,axis='y',be=.02,parent=None):
 b.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=(x,y,z),rotation=(pi/2 if axis=='y' else 0,pi/2 if axis=='x' else 0,0))
 o=b.context.object
 for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
 return finish(o,c,be,parent)
def label(x,y,z,word,size,c=ink,parent=None):
 b.ops.object.text_add(location=(x,y,z),rotation=(pi/2,0,0));o=b.context.object;d=o.data;d.body=word;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=.002;d.bevel_depth=.001
 return finish(o,c,0,parent)
def patch(label,rows,cols,xyz,c,parent=None,thick=.015):
 verts=[xyz(u/cols,v/rows) for v in range(rows+1) for u in range(cols+1)]
 faces=[(i,i+1,i+cols+2,i+cols+1) for j in range(rows) for i in range(j*(cols+1),j*(cols+1)+cols)]
 d=b.data.meshes.new(label);d.from_pydata(verts,[],faces);o=b.data.objects.new(label,d);scene.collection.objects.link(o);finish(o,c,0,parent)
 o.modifiers.new('Soft edges','SOLIDIFY').thickness=thick
 for p in d.polygons:p.use_smooth=True
 return o
# Run in Blender background mode from the application root.
# Four units across a 12" deck, orthographic front. Each material pass
# shares a camera and studio, so the arm can pivot around its real bearing.
scene.cycles.samples=15
scene.render.image_settings.file_format='WEBP'

scene.render.image_settings.color_mode='RGBA'
output=os.path.abspath('public/mixtape')
carbon=mat("Enamel","252429",.31,.37,0,260)
steel=mat("Turned aluminium","CAC7BD",.26,.90)
vinyl=mat("Vinyl","111118",.205,.46)
jet=mat("Rubber","121218",.62)
alloy=mat('Cast alloy','545458',.26,.72)
rose=mat("Rose rim","CE465F",.26,.52)
def ring(x,y,z,r,t,c):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=192,minor_segments=8,location=(x,y,z),rotation=(pi/2,0,0))
 o=b.context.object
 for p in o.data.polygons:p.use_smooth=True
 finish(o,c)
def bolt(x,y,z):
 cyl(x,y,z,.035,.03,steel,be=.006)
 box(x,y-.016,z,.049,.004,.008,jet,.002).rotation_euler.y=.62
def bearing(x,z):
 for r,y,c in [(.292,-.21,jet),(.267,-.258,alloy),(.246,-.302,steel),(.231,-.36,carbon),(.175,-.419,alloy),(.149,-.46,steel)]:
  cyl(x,y,z,r,.06,c,be=.013)
 for i in range(32):
  t=i*pi/16;box(x+.203*cos(t),-.393,z+.203*sin(t),.021 if i%4 else .037,.006,.007,iv,.002).rotation_euler.y=-t
def stage():
 box(0,0,0,4.04,.3,3.94,rose,.107)
 box(0,-.093,.018,4.015,.184,3.9,carbon,.084)
 for x in (-1.87,1.87):
  for z in (-1.78,1.81):bolt(x,-.193,z)
 box(0,-.193,-1.652,3.48,.05,.482,jet,.023)
 for i in range(11):
  box(0,-.23,-1.856+i*.041,3.37,.024,.021,alloy if i%3 else steel,.006)
 box(-1.081,-.247,-1.67,1.006,.044,.294,carbon,.022)
 label(-1.081,-.279,-1.67,'pairfect',.219,iv)
 for r,y,c in [(1.592,-.202,jet),(1.566,-.249,steel),(1.541,-.298,alloy),(1.516,-.34,jet)]:
  cyl(-.30,y,.15,r,.067,c)
 ring(-.30,-.288,.15,1.547,.009,metal)
 for i in range(132):
  t=i*pi/66
  box(-.30+1.523*cos(t),-.343,.15+1.523*sin(t),.019,.013,.009,steel,.002).rotation_euler.y=-t
 bearing(1.56,1.17)
 box(1.56,-.266,-.595,.242,.168,.075,jet,.02)
 for x in (1.49,1.632):cyl(x,-.42,-.595,.024,.19,metal,be=.007)
 for x,z in ((-1.67,1.52),(1.58,-1.64)):
  cyl(x,-.232,z,.134,.063,jet)
  cyl(x,-.285,z,.105,.066,metal)
  ring(x,-.322,z,.07,.006,alloy)
  box(x,-.328,z+.055,.012,.012,.076,ink,.002)
def disc():
 cyl(0,0,0,1.5,.045,vinyl,be=.014)
 ring(0,-.022,0,1.484,.008,steel)
 base=mat("Wine","72152A",.36)
 cyl(0,-.026,0,1.263,.018,base,be=.008)
 random.seed(5)
 for j,(count,k) in enumerate([(8,1.18),(7,.99),(6,.83),(6,.65),(5,.51)]):
  for i in range(count):
   theta=i*2*pi/count+j*1.35
   size=k*random.uniform(.97,1.035)
   c=mat('Pressed damask',['ED2045','9E042B','B40835','EC1744','810E23'][(i+2*j)%5],.48,grain=64)
   def petal(u,v):
    a=theta+1.67*(u-.5)+v*.27
    r=size*(.55+.45*v)*(.88+.16*sin(pi*u)+.036*sin(18*u+theta)*v)
    return (r*cos(a),-.063-.051*j-.07*(v*(.58+.45*sin(pi*u))+.51*u+.07*sin(13*u+theta)+.09*cos(a*13)),r*sin(a))
   patch('Pressed petal',10,44,petal,c,None,.006)
 cyl(0,-.444,0,1.466,.022,mat('Clear resin','FFFAFB',.132,0,1),be=.01)
 for i in range(91):
  r=.512+.0104*i
  if i%22==0: ring(0,-.459,0,r,.0035,alloy)
  else: ring(0,-.457,0,r,.002,matGroove)
 cyl(0,-.48,0,.479,.04,paper)
 ring(0,-.506,0,.455,.004,red)
 cyl(0,-.514,0,.056,.045,steel)
def arm():
 for x,y,z,w,d,h,c,r in [(1.56,-.55,.39,.082,.084,2.69,metal,.039),(1.56,-.557,1.542,.199,.21,.34,carbon,.04),(1.56,-.59,-.91,.119,.11,.245,alloy,.015)]:
  box(x,y,z,w,d,h,c,r)
 for z in [1.41,1.44,1.47,1.56,1.6,1.65]:cyl(1.56,-.557,z,.112,.02,steel,'z',.006)
 cyl(1.56,-.595,1.17,.14,.15,carbon)
 cyl(1.56,-.677,1.17,.091,.035,metal)
 bolt(1.56,-.70,1.17)
 box(1.56,-.62,-1.07,.183,.17,.367,jet,.02)
 box(1.56,-.635,-1.238,.172,.16,.061,red,.01)
 for z in [-1.05,-.973]:bolt(1.56,-.71,z)
 box(1.673,-.579,-1.075,.29,.055,.032,steel,.011)
matGroove=mat('Lathe','291F27',.31,.38)
b.ops.object.camera_add(location=(0,-12,0));cam=b.context.object
cam.rotation_euler=(pi/2,0,0)
cam.data.type='ORTHO'
scene.camera=cam
for pos,size,pow,col in [((-4,-5,6),4,580,(1,.91,.82)),((4,-3,1),2.8,275,(.88,.92,1)),((1,1,4),2.7,675,(1,.92,.86)),((-5,-1,-2),2,180,(1,.82,.78))]:
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=pow;o.data.color=col;o.data.shape='DISK';o.data.size=size
 o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
for layer,fn,w,n in [('player',stage,4.4,896),('arm',arm,4.4,800),('vinyl',disc,3.04,704)]:
 if len(a)>1 and layer not in a:continue
 for obj in list(scene.objects):
  if obj.type not in ['CAMERA','LIGHT','EMPTY']:obj.hide_render=True
 fn()
 scene.render.image_settings.quality=90 if layer=='vinyl' else 94
 cam.data.ortho_scale=w
 scene.render.resolution_x=scene.render.resolution_y=n
 scene.render.filepath=os.path.join(output,layer+'.webp')
 b.ops.render.render(write_still=True)
