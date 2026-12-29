// A small model of the clinic system: bookings are saved with their event in an outbox, the outbox goes to Kafka,
// and the notification service reads from Kafka. A stopped part keeps what it has.
const byId = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const stations = byId("stations");
const parts = ["scheduling", "kafka", "notification"].map((id) => ({ id, box: byId(id), tray: byId(id).querySelector(".tray"), items: 0 }));
const [outbox, kafka, alerts] = parts;
const running = { kafka: true, notification: true };
let booked = 0;
let flying = 0;
let timer = null;

function draw() {
  for (const part of parts) {
    const size = 24; // dot and gap
    const room = Math.floor((part.tray.clientWidth + 7) / size) * Math.floor((part.tray.clientHeight + 7) / size);
    const wanted = Math.min(part.items, room);
    while (part.tray.children.length > wanted) part.tray.lastChild.remove();
    while (part.tray.children.length < wanted) part.tray.append(dot());
  }
  byId("booked").textContent = booked;
  byId("held").textContent = outbox.items ? `${outbox.items} waiting` : "";
  byId("waiting").textContent = kafka.items;
  byId("delivered").textContent = alerts.items;
  byId("toggle-kafka").textContent = running.kafka ? "Stop Kafka" : "Start Kafka";
  byId("toggle-notification").textContent = running.notification ? "Stop notifications" : "Start notifications";
  kafka.box.classList.toggle("stopped", !running.kafka);
  alerts.box.classList.toggle("stopped", !running.notification);
}

function dot() {
  const element = document.createElement("span");
  element.className = "dot";
  return element;
}

function move(from, to) {
  const start = (from.tray.lastElementChild ?? from.tray).getBoundingClientRect();
  from.items--;
  flying++;
  const arrive = () => {
    flying--;
    to.items++;
    draw();
    explain();
    run();
  };
  draw();
  if (calm) return arrive();
  const area = stations.getBoundingClientRect();
  const end = to.tray.getBoundingClientRect();
  const moving = dot();
  moving.classList.add("fly");
  stations.append(moving);
  const at = (x, y) => ({ transform: `translate(${x - area.left}px, ${y - area.top}px)` });
  moving.animate([at(start.left, start.top), at(end.left + 4, end.bottom - 17)], { duration: 420, easing: "ease-in-out" })
    .finished.finally(() => {
      moving.remove();
      arrive();
    });
}

/** Takes one step at a time while there is something to do. */
function run() {
  if (timer) return;
  const canSend = () => running.kafka && outbox.items > 0;
  const canRead = () => running.kafka && running.notification && kafka.items > 0;
  if (!canSend() && !canRead()) return;
  timer = setTimeout(() => {
    timer = null;
    if (canRead()) move(kafka, alerts);
    if (canSend()) move(outbox, kafka);
    run();
  }, calm ? 0 : 170);
}

function explain() {
  const waiting = outbox.items + kafka.items + flying;
  const events = waiting === 1 ? "1 event waits" : `${waiting} events wait`;
  let text;
  if (!running.kafka) {
    text = waiting ? `Kafka is stopped, but bookings still go through. ${events} safely until it is back.`
      : "Kafka is stopped. Book some appointments and see what happens.";
  } else if (!running.notification) {
    text = waiting ? `The notification service is stopped. ${events} in Kafka, and nobody at the reception notices.`
      : "The notification service is stopped. Book some appointments and see what happens.";
  } else {
    text = waiting ? "Events are on their way to the doctor."
      : `All ${booked} bookings have become alerts. Nothing was lost.`;
  }
  if (byId("status").textContent !== text) byId("status").textContent = text;
}

function book(count) {
  booked += count;
  outbox.items += count;
  draw();
  explain();
  run();
}

function toggle(name) {
  running[name] = !running[name];
  draw();
  explain();
  run();
}

byId("book").addEventListener("click", () => book(5));
byId("toggle-kafka").addEventListener("click", () => toggle("kafka"));
byId("toggle-notification").addEventListener("click", () => toggle("notification"));
addEventListener("resize", draw);
draw();
document.fonts.ready.then(() => book(5));
