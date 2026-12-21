import {useLayoutEffect, useRef} from 'react'

const ease = 'cubic-bezier(.22,1,.36,1)'
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Only animate a change in the selected view. Keep form state and map instances mounted.
export function useViewChange(view) {
  const ref = useRef(null)
  const previous = useRef(view)
  useLayoutEffect(() => {
    const changed = previous.current !== view
    previous.current = view
    const node = ref.current
    if (!changed || !node?.animate || reduced() || node.querySelector('dialog[open]')) return
    const animation = node.animate(
      [{opacity: .58, translate: '0 5px'}, {opacity: 1, translate: '0 0'}],
      {duration: 215, easing: ease}
    )
    return () => animation.cancel()
  }, [view])
  return ref
}

// Slide just the selection background, never the label or its hit area.
export function useSelectionTrack(value) {
  const group = useRef(null)
  const track = useRef(null)
  useLayoutEffect(() => {
    const root = group.current
    const marker = track.current
    if (!root || !marker) return
    const selected = root.querySelector('[aria-pressed=true], [aria-current=page]')
    if (!selected) return
    let last
    function place(animate) {
      const {offsetLeft:x, offsetTop:y, offsetWidth:width, offsetHeight:height} = selected
      if (last && x===last.x && y===last.y && width===last.width && height===last.height) return
      last = {x,y,width,height}
      const target = selected.getBoundingClientRect()
      const start = marker.getBoundingClientRect()
      marker.getAnimations?.().forEach(a => a.cancel())
      marker.style.width = width+'px'
      marker.style.height = height+'px'
      marker.style.left = x+'px'
      marker.style.top = y+'px'
      if (!animate || !start.width || !target.width || !marker.animate || reduced()) return
      marker.animate([
        {translate:(start.left-target.left)+'px '+(start.top-target.top)+'px', scale:(start.width/target.width)+' 1'},
        {translate:'0 0',scale:'1 1'}
      ], {duration:260, easing:ease})
    }
    place(true)
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(() => place(false))
    observer.observe(root)
    root.querySelectorAll('button,a').forEach(item=>observer.observe(item))
    return () => observer.disconnect()
  }, [value])
  return {group,track}
}
