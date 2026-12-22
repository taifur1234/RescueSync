# RescueSync · Nexathon PS-11

Use the two PNG files for 16:9 slides. Use the SVG files to edit text and shapes in a vector editor. Keep [the two-page PDF](RescueSync-diagrams.pdf) available for offline viewing.

## Slide 1 · System architecture

**Speaker notes · 30 seconds**

“Citizen SOS bhejta hai toh Netlify par hosted React app request ko Render ke Express API tak pahunchati hai. Server session aur role check karta hai aur Atlas mein incident save karta hai. Dispatch engine OSRM se driving time aur distance leta hai. Offer save hone par Socket.IO dashboards ko update ka signal deta hai. Citizen ko responder dikhta hai aur admin dekh sakta hai ki us volunteer ko kyun chuna gaya.”

**Point to the three columns** as you follow one SOS from the citizen to the API and the database. Trace the green arrow back to the dashboards.

## Slide 2 · Dispatch algorithm

**Speaker notes · 40 seconds**

“Pehla decision hai kaunsa incident urgent hai. Doosra hai kaun wahan pahunch sakta hai. System 25 kilometre ke andar eligible volunteers dekhta hai. Maan lijiye ek volunteer paas hai, lekin uska road blocked hai. Doosre ke paas required skill aur open route hai, toh system usse offer bhej sakta hai. Accept karne ke liye 30 seconds milte hain. Decline ya timeout par system dobara match karta hai. Agar koi eligible volunteer nahi milta, toh admin ko alert milta hai aur request queue mein rehti hai.”

**Demo cue** — In Admin → Rescue simulation, jump to minute 1. Switch plans to show Team C staying with Palasia in the fixed plan and moving to Khajrana in RescueSync. At minute 2 show Team A’s detour. Select Results and Compare plans.

## Details for technical questions

- **Eligibility.** The live shortlist uses straight-line distance within 25 km, GPS accuracy of 150 m or better when reported, availability, verification and previous attempts. Demo responders and real responders have separate pools.
- **Selection.** Free responders come first. The comparator then prefers a known driving route, a primary skill match, lower driving time, shorter road distance, a closer 100 m distance band, higher match score and finally stable ID order. The score combines proximity, matched skills and ratings. Groq supports voice and text features. Dispatch follows explicit rules.
- **When routing fails.** A confirmed inaccessible route is excluded. Missing road estimates can fall back to straight-line distance. If a relevant closure requires a route check and that check fails, the candidate is skipped for that pass. OSRM estimates do not include live traffic.
- **Replanning.** An admin publishes a closure. The engine checks affected pending offers for a usable detour or replacement. A new critical call can displace a lower-priority pending offer when no free match is available. Accepted work stays assigned. A unique database index prevents two active assignments for one volunteer.
- **Persistence.** Atlas stores rescue records and assignment explanations. Live GPS fixes and temporary closures use server memory. Closure zones expire after 15 minutes. The comparison drawer only has a saved decision for automatic offers recorded after Phase 16.1 is deployed.
- **Simulation.** The Indore exercise runs in the browser using a fictional weighted road network and Dijkstra’s algorithm. Its two-minute simulated dispatch delay differs from the live 30-second acceptance window. Both simulated plans share the same incidents, service times and closure. Fixed teams handle their specialty in report order.
- **Results at minute 50.** RescueSync reached 10 of 10 incidents, the fixed plan reached 9. Critical response averaged 7.3 versus 13.3 minutes. For the same nine incidents the averages were 19.3 versus 19.9 minutes. Across all reached incidents they were 22.1 versus 19.9 minutes because the fixed plan had yet to reach Rau. These figures describe this exercise only.

## Implementation references

[API proxy](../../frontend/scripts/netlify.mjs) · [Live updates](../../backend/services/live.js) · [Dispatch](../../backend/services/dispatch.js) · [Road access](../../backend/services/closures.js) · [Ranking](../../frontend/src/components/roadMatch.js) · [Simulation](../../frontend/src/components/simulation.js)
