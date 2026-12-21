import { Link } from 'react-router-dom'
import mark from '../assets/mark.svg'

export function Brand({ home = false }) {
  return <Link to={home ? "#home" : "/"} onClick={home ? () => window.scrollTo(0, 0) : undefined} className="inline-flex items-center gap-2 text-[19px] min-[370px]:text-[23px] font-extrabold tracking-[-.05em] sm:text-[27px]">
    <img src={mark} alt="" width="42" height="42" className="size-8 min-[370px]:size-9 sm:size-11" />RescueSync
  </Link>
}

export function Contours() {
  return <svg aria-hidden="true" viewBox="0 0 720 300" className="pointer-events-none absolute bottom-0 left-0 w-[760px] max-w-full text-white/15" fill="none" stroke="currentColor" strokeWidth=".8">
    {Array.from({length: 18}, (_, i) => <path key={i} transform={`translate(${-5*i} ${i*9})`} d="M-10 8C170 35 56 180 245 183S380 272 520 230S655 314 742 317"/>)}
  </svg>
}

