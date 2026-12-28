import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { catalog, kinds, type Battle } from '../battles/catalog'
import { duration, frame, stageAt, tints } from '../battles/script'
import { scene3d, type Scene3d, type Shot } from '../battles/scene3d'
import { plan2d } from '../battles/plan2d'
import { placeOf, type Place } from '../battles/place'
import { kindsOf, sideOf } from '../battles/army'
import { pixelsPerMeter, type CityPlan } from '../city3d'
import { growthOf, planAt } from '../growth'
import { cityOwner } from '../tidings'
import { resolve } from '../temporal'
import { formatDate } from '../calendar'
import { useStore } from '../store'
import { useBack } from '../back'
import type { WorldData } from '../types'
import { bannerOf, Flag } from './Heraldry'
import { assetUrl, loadPlan } from './ui'
import './battle-replay.css'

const cache = new WeakMap<WorldData,Battle[]>()
export function battles(world: WorldData) {
  let list = cache.get(world)
  if (!list) {
    list = catalog(world)
    cache.set(world,list)
  }
  return list
}

export function BattleButton({place,event,city,label}:{place?:string; event?:string; city?:string; label?:string}) {
  const world = useStore(s => s.world!)
  const [open,setOpen] = useState(false)
  const list = useMemo(() => battles(world).filter(b =>
    (place && b.placeId === place) || (event && b.eventIds.includes(event)) || (city && b.city === city)
  ),[world,place,event,city])
  if (!list.length) return null
  return <>
    <button className="br-open" type="button" onClick={()=>setOpen(true)}>{label ? label+' · '+list.length : city ? 'События рядом · '+list.length : 'Реконструкция'}</button>
    {open && <BattleReplay list={list} close={()=>setOpen(false)} />}
  </>
}

export function BattleReplay({list,close,onPick}:{list:Battle[];close:()=>void;onPick?:(b:Battle)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cal = useStore(s=>s.world!.calendar)
  const [selected,select] = useState(list.length===1 ? list[0] : null)
  const [query,search] = useState('')
  useBack(true,close)
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return createPortal(<dialog className="br-dialog" ref={dialog} onCancel={close}
    onKeyDown={e=>e.stopPropagation()} aria-label="Реконструкция событий">
    {selected ? <Player key={selected.id} b={selected} close={close} back={list.length>1 ? ()=>select(null) : undefined} /> :
      <section className="br-list">
        <header><h2>Сражения и события</h2><button onClick={close}>Закрыть</button></header>
        <input type="search" aria-label="Поиск по истории" placeholder="Название, место или год" value={query} onChange={e=>search(e.target.value)}/>
        {list.filter(b=>(b.title+' '+b.location+' '+formatDate(cal,b.date)).toLowerCase().includes(query.toLowerCase())).map(b=>
          <button key={b.id} onClick={()=>{select(b);onPick?.(b)}}><small>{formatDate(cal,b.date)}</small>{b.title}</button>)}
      </section>}
  </dialog>,document.body)
}

function Player({b,close,back}:{b:Battle;close:()=>void;back?:(()=>void)}) {
  const cal=useStore(s=>s.world!.calendar)
  const [top,setTop]=useState(false)
  const [failed,setFailed]=useState(false)
  const [playing,play]=useState(true)
  const [speed,rate]=useState(1)
  const [time,show]=useState(0)
  const [story,read]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null), sheet=useRef<HTMLCanvasElement>(null)
  const current=useRef(0), run=useRef({playing:true,speed:1}), stage3d=useRef<Scene3d|null>(null)
  const [mobile]=useState(()=>window.matchMedia('(max-width: 600px), (max-height: 520px)').matches)
  const [place,put]=useState<Place>()
  const [built,setBuilt]=useState(false)
  const [shot,aim]=useState<Shot>('all')
  const world=useStore(s=>s.world!)
  run.current={playing:playing && !story,speed}
  // место боя: город таким, каким он был в тот год, либо местность рядом
  useEffect(()=>{
    let active=true
    const set=(full?:CityPlan)=>{
      if(!active)return
      const plan=full && b.city ? planAt(full,growthOf(world,b.city,b.date),b.city,26) : full
      put(placeOf(b,plan,pixelsPerMeter,plan?.scene?.style,mobile))
    }
    if(b.plan)loadPlan<CityPlan>(b.plan).then(set).catch(()=>set())
    else set()
    return ()=>{active=false}
  },[b,mobile,world])
  useEffect(()=>{
    if(!place || failed)return
    let active=true, view:Scene3d|null=null
    const el=canvas.current!
    const fallback=()=>{if(!active)return;setFailed(true);setTop(true)}
    const prov=world.provinces?.find(p=>p.cityMapId===b.city)
    const id=b.city ? cityOwner(world,b.city,b.date) : null
    const owner=world.states.find(q=>q.id===id)
    const f=owner && resolve(owner,b.date)
    const home={state:f?.name ?? place.plan.scene?.country ?? '',culture:prov?.culture ?? 'imperial',gov:f?.government,population:f?.population}
    // сначала надпись на экране, потом стройка
    const wait=setTimeout(()=>{
      scene3d(el,b,place,kindsOf(b,place,[sideOf(world,b,0,home),sideOf(world,b,1,home)]),
        {...home,heraldry:bannerOf(f)},mobile,()=>active,aim).then(v=>{
        if(!active){v.dispose();return}
        view=v
        if(el.clientWidth)v.resize(el.clientWidth,el.clientHeight)
        stage3d.current=v
        if((import.meta as {env?:{DEV?:boolean}}).env?.DEV)Object.assign(window,{__battle:v})
        setBuilt(true)
      }).catch(error=>{console.warn('Нет доступа к 3D',error);fallback()})
    },50)
    el.addEventListener('webglcontextlost',fallback)
    return ()=>{
      active=false
      clearTimeout(wait)
      setBuilt(false)
      stage3d.current=null
      el.removeEventListener('webglcontextlost',fallback)
      view?.dispose()
    }
  },[b,place,mobile,failed,world])
  useEffect(()=>{
    if(!place)return
    const el=(top?sheet:canvas).current!
    const flat=top ? plan2d(el,b,place,mobile) : null
    const resize=()=>{if(el.clientWidth && el.clientHeight)(flat ?? stage3d.current)?.resize(el.clientWidth,el.clientHeight)}
    const ro=new ResizeObserver(resize)
    ro.observe(el)
    resize()
    let last=performance.now(), label=0, id=0
    function tick(now:number) {
      id=requestAnimationFrame(tick)
      const dt=Math.max(0,Math.min(100,now-last))
      last=now
      const ready=flat || stage3d.current?.ready()
      if(run.current.playing && ready){
        current.current=Math.min(1,current.current+dt*run.current.speed/(duration*1000))
        if(now-label>80 || current.current===1){show(current.current);label=now}
        if(current.current===1)play(false)
      }
      const f=frame(b,current.current,mobile,{ranks:place!.ranks,files:place!.files})
      if(flat)flat.draw(f)
      else stage3d.current?.draw(f,dt/1000,now/1000)
    }
    id=requestAnimationFrame(tick)
    return ()=>{cancelAnimationFrame(id);ro.disconnect();flat?.dispose()}
  },[b,place,mobile,top,built])
  const seek=(v:number)=>{current.current=v;show(v)}
  const look=(s:Shot)=>{aim(s);stage3d.current?.shot(s)}
  const stage=stageAt(time)
  return <section className="br-player">
    <header>
      <div>
        <small>{formatDate(cal,b.date)} · {kinds[b.kind]}{b.location!==b.title ? ' · '+b.location : ''}</small>
        <h2>{b.title}</h2>
      </div>
      <div className="br-group">{back && <button onClick={back}>К списку</button>}<button onClick={close}>Закрыть</button></div>
    </header>
    <div className="br-picture">
      <canvas ref={canvas} aria-label={b.title} style={top?{display:'none'}:undefined}/>
      {top && <canvas key="plan" ref={sheet} aria-label={b.title+', вид сверху'}/>}
      {!top && !built && !failed && <p className="br-wait">Готовлю место событий</p>}
      {!top && built && <div className="br-views br-shots">
        <button aria-pressed={shot==='all'} onClick={()=>look('all')}>Общий план</button>
        <button aria-pressed={shot==='near'} onClick={()=>look('near')}>Рядом</button>
      </div>}
      <div className="br-views">
        <button disabled={failed} aria-pressed={!top} onClick={()=>setTop(false)}>3D</button>
        <button aria-pressed={top} onClick={()=>setTop(true)}>Сверху</button>
      </div>
      {failed && <small className="br-notice">3D недоступно</small>}
      {story && <article>
        <h3>Из хроники</h3>
        <small>Расположение отрядов и масштаб условны. Численность приведена по хронике, где она известна.</small>
        <p>{b.story || 'Подробности не сохранились.'}</p>
        {b.outcome && !b.story.includes(b.outcome) && <p>{b.outcome}</p>}
        {b.losses && !b.story.includes(b.losses) && <p>Потери · {b.losses}</p>}
      </article>}
    </div>
    <div className="br-sides">{b.sides.map((s,i)=><span key={i}>{s.name && <>
      {s.heraldry ? <Flag heraldry={s.heraldry} width={30}/> : s.flag ? <img src={assetUrl(s.flag)} alt=""/> : <i style={{background:tints(b)[i]}}/>}
      {s.name}</>}</span>)}</div>
    <footer>
      <div className="br-stage"><div>
        <small>По преданию · Этап {stage+1} из 4</small>
        <h3>{b.stages[stage]}</h3>
      </div>
      <button onClick={()=>read(!story)} aria-pressed={story}>{story?'К сцене':'Хроника'}</button></div>
      <div className="br-controls">
        <button className="br-play" disabled={story} onClick={()=>{if(time===1)seek(0);play(!playing)}}>{playing?'Пауза':time===1?'Сначала':'Пуск'}</button>
        <input type="range" min={0} max={1000} value={Math.round(time*1000)} step={1} aria-label="Ход события" onChange={e=>seek(+e.target.value/1000)}/>
        <output>{Math.floor(time*duration)} / {duration} с</output>
        <select value={speed} aria-label="Скорость" onChange={e=>rate(+e.target.value)}>
          {[.5,1,1.5,2,4].map(v=><option key={v} value={v}>{String(v).replace('.',',')}×</option>)}
        </select>
      </div>
    </footer>
  </section>
}
