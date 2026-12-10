# Ticket Seller 3D

Pick a bus seat by walking through the bus. Look at the coach at the stand, step inside, slice the roof off for a seat map, sit in a seat to see the view, then book.

**Practice version:** fares and coaches are samples, no payment is taken and no real ticket is issued.

## Run it

    npm install
    npm run dev      # http://localhost:5173
    npm test
    npm run build    # one self-contained dist/index.html

## Where things are

| File | What it holds |
| --- | --- |
| `src/layouts.ts` | Seat plans as data. Add a coach here |
| `src/booking.ts` | Seat limit, 10 minute hold, totals |
| `src/bus.ts` | The 3D bus, built from a seat plan |
| `src/world.ts`, `src/people.ts` | Terminal, road, passengers |
| `src/stage.ts` | Camera moves and seat picking |
| `src/main.ts` | Booking panel |

Next: booking server, payments, apps, then launch, plane and train.
