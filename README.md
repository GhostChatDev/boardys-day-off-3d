# Boardy's Day Off

A low-poly browser game where Boardy spends one day delivering introductions on a scooter until the sun goes down. Fan-made, free, and not an official Boardy product.

## The day

You play Boardy: a fitted blue suit, a cardboard box for a head, and a scooter. The glowing cards floating around town are introductions that haven't been made yet. Ride to the right person, deliver, and you get a box and a little respect.

Every introduction you make books something, so meeting invites come after you down the street. Deliver to the wrong person and you've made an introduction nobody wanted.

The sun is the clock. When it touches the horizon the day ends and your score is read out.

## Two scores, not one

Boxes reward volume. Respect rewards taste. A greedy run loses respect even when the cards land, so the best day is the fewest, best-matched handoffs rather than the most deliveries.

## Run it

It needs a web server, so opening `index.html` from disk will not work.

    npx serve .

or

    python3 -m http.server 8080

then open the local address it prints.

## Controls

One input. Tap or click the ground and Boardy rides there. Everything else is timing.

## Built with

Three.js on WebGL2, fixed 3/4 camera, no build step, no physics engine, no external art. Ground has reference marks so speed reads at a glance, and there's a read-only `window.__game` object for debugging.

## What a passing build means

The build counts as done when the page loads without console errors, the ground responds to a tap, a delivery changes the score, and a refresh resets the day cleanly. Checks that cannot fail are not checks.

## Credits

Concept and build by Ghost Chat Dev. Made with permission from Boardy: free to play, never sold, and labelled fan-made wherever it is shared.

Built by [Ghost Code Dev](https://ghostchat.tech/)
