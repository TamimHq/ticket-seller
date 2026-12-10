# Ticket Seller 3D

Book a bus seat the cinematic way: buses drive a hill road above the clouds, the camera rises, the roofs lift off, you pick a seat, dive into it, look around in 360 degrees and get your ticket.

**Practice version:** fares and coaches are samples, no payment is taken and no real ticket is issued.

## Run it

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build    # site in dist/

## Where things are

| File | What it holds |
| --- | --- |
| `src/layouts.ts` | Seat plans as data. Add a coach here |
| `src/booking.ts` | Seat limit, 10 minute hold, totals |
| `src/world.ts` | Moving road, coaches, camera and clickable seats |
| `src/pano.ts` | Drag-to-look 360 degree view |
| `src/main.ts` | The journey from opening shot to ticket |
| `src/hotspots.json` | The outline of every seat |
| `public/media/` | Films and pictures |
| `tools/` | Makes the layout plates and seat outlines for a new coach |
