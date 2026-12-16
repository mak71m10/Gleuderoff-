import * as T from 'three'
import type { Heraldry } from '../types'

// Эмблема и деление поля совпадают с карточкой страны. Загрузка одна на город.
export function skyline(scene: T.Scene, mobile: boolean, sites: [number,number,number][], heraldry: Heraldry | undefined,
  center: [number,number], radius: number, underground: boolean) {
  const count = sites.length
  const pole = new T.InstancedMesh(new T.CylinderGeometry(.047,.075,3.35,5), new T.MeshLambertMaterial({ color: '#76502e' }), count)
  const cloth = new T.PlaneGeometry(3,2, mobile ? 6 : 12, 2).translate(1.5,2.1,0)
  const dye = new T.MeshLambertMaterial({ color: heraldry?.colors[0] ?? '#943c30', side: T.DoubleSide })
  const flags = new T.InstancedMesh(cloth, dye, count)
  flags.name = 'Стяги'
  let disposed = false
  if (count && heraldry && typeof document !== 'undefined') {
    // Отложенный импорт не затягивает интерфейс в автономные проверки геометрии.
    void import('./flagImage').then(async ({ flagImage }) => {
      if (disposed) return
      const image = await flagImage(heraldry)
      if (!image || disposed) return
      dye.map = new T.Texture(image)
      dye.map.colorSpace = T.SRGBColorSpace
      dye.map.needsUpdate = true
      dye.color.set('#ffffff')
      dye.needsUpdate = true
    })
  }
  const n = underground ? 0 : mobile ? 9 : 22
  const wing = new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([0,0,.24, .26,.06,0, 0,0,-.22, .26,.06,0, .59,0,-.22, 0,0,-.22],3))
  const flock = new T.InstancedMesh(wing,new T.MeshBasicMaterial({ color: '#352e2c', side: T.DoubleSide }),n*2)
  flock.name = 'Птицы над городом'
  const meshes = [pole,flags,flock]
  for (const mesh of meshes) { mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh) }
  const m = new T.Matrix4(), pose = new T.Object3D()
  const pos = cloth.attributes.position
  return {
    tick(t: number, night: number, eye: T.Vector3) {
      let shown = 0
      for (const [x,y,z] of sites) {
        if ((x-eye.x)**2 + (y-eye.y)**2 + (z-eye.z)**2 > (mobile ? 360 : 670)**2) continue
        pole.setMatrixAt(shown,m.makeTranslation(x,y+1.5,z))
        flags.setMatrixAt(shown++,m.makeRotationY(-.44+.09*Math.sin(t*1.6+x)).setPosition(x,y,z))
      }
      flags.count = pole.count = shown
      if (shown) {
        flags.instanceMatrix.needsUpdate = pole.instanceMatrix.needsUpdate = true
        for (let i=0;i<pos.count;i++) {
          const x = pos.getX(i)
          pos.setZ(i,x*.105*Math.sin(3*x-4*t+.21*pos.getY(i)))
        }
        pos.needsUpdate = true
        cloth.computeVertexNormals()
      }
      flock.count = night > .52 || eye.y > 320 ? 0 : n*2
      if (!flock.count) return
      for (let i=0;i<n;i++) {
        const d = Math.min(radius*.39,64) + (i%7)*2, a = t*.17+i*.087+Math.floor(i/6)*3
        pose.position.set(center[0]+Math.cos(a)*d,43+Math.sin(t*.72+i)*1.6+i*.43,center[1]+Math.sin(a)*d)
        for (let j=0;j<2;j++) {
          const side = j ? 1 : -1
          pose.rotation.set(0,-a,side*(.14+.52*Math.sin(11*t+i)), 'YXZ')
          pose.scale.x = side
          pose.updateMatrix()
          flock.setMatrixAt(i*2+j,pose.matrix)
        }
      }
      flock.instanceMatrix.needsUpdate = true
    },
    dispose() {
      disposed = true
      dye.map?.dispose()
      for (const mesh of meshes) { scene.remove(mesh); mesh.dispose(); mesh.geometry.dispose(); mesh.material.dispose() }
    }
  }
}
