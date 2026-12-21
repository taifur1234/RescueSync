export default function SignalLandscape() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 h-full w-full" viewBox="0 0 1160 300" preserveAspectRatio="xMaxYMax slice">
      <defs>
        <linearGradient id="sunset">
          <stop stopColor="#782609"/><stop offset=".54" stopColor="#a53505"/><stop offset="1" stopColor="#f58438"/>
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#782609"/><stop offset=".36" stopColor="#872606"/><stop offset=".74" stopColor="#872606" stopOpacity="0"/>
        </linearGradient>
        <path id="pine" d="M0 0 -6 13 -3 12 -9 23 -5 22 -11 34 -1 32 -1 40 1 40 1 32 11 34 5 22 9 23 3 12 6 13Z"/>
      </defs>
      <path fill="url(#sunset)" d="M0 0H1160V300H0Z"/>
      <circle cx="910" cy="144" r="88" fill="#ffce83"/>
      <path fill="#df632b" d="M360 260 575 137 635 164 720 103 764 133 800 124 870 169 927 136 986 163 1104 82 1160 120V300H360Z"/>
      <path fill="#ae4017" d="M350 250 635 178 687 191 825 140 897 185 965 168 1018 190 1160 124V300H350Z"/>
      <path fill="#782809" d="M300 300 640 213 704 229 807 198 915 239 1160 170V300Z"/>
      <g stroke="#421e15" strokeWidth="3" fill="none">
        <path d="M967 207 989 77 1011 207M971 188 1003 159 980 131 995 111M1007 188 975 159 998 131 983 111M989 77V58M979 119H999M972 160H1006"/>
        <circle cx="989" cy="58" r="4" fill="#421e15"/>
        {[15,26,37].map((r,index) => <path key={r} className="signal-wave" style={{animationDelay:index*100+'ms'}} stroke="#fff1d8" strokeLinecap="round" d={`M${989-r*.7} ${58-r*.7}a${r} ${r} 0 0 0 0 ${1.4*r} M${989+r*.7} ${58-r*.7}a${r} ${r} 0 0 1 0 ${1.4*r}`}/>)}
      </g>
      <g fill="#421e15">
        <path d="M500 300 700 256 780 267 875 233 924 225 962 196 1014 192 1070 215 1160 184V300Z"/>
        {Array.from({length: 36}, (_, i) => <use key={i} href="#pine" transform={`translate(${730+i*13} ${280-i*2.4+Math.sin(i*.6)*8}) scale(${.5+(i%5)*.15+(i>27?1:0)}) translate(0 -36)`}/>)}
      </g>
      <path fill="url(#shade)" d="M0 0H1160V300H0Z"/>
    </svg>
  )
}
