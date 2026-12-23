// What `turn.tla.ts` checks for two tabs and three saves, proved for any number of both: a save that
// may write (`mayWrite` in payload/src/collections/turn.ts) never writes over a text its tab does
// not know. The steps are those of the model, with their names.
//
// Assumed, and not proved here: the database takes each number once (`take` in turn.ts, which
// `turn.tear.ts` runs on SQLite), a tab sends one save at a time, and no save takes longer than
// the lease. `MayWrite` is a copy of the function in TypeScript: change them together.
//
//     bun run test:proofs

datatype Turn = Turn(number: nat, tab: nat, isOld: bool)

// Tabs are numbered from 1; a form that is loaded again gets a number nobody had. 0 is nobody.
datatype Step = Idle | Read(stored: nat, last: Turn) | Taken(mine: nat)

datatype Form = Form(step: Step, seen: nat, knows: nat)

datatype World = World(forms: map<nat, Form>, last: Turn, text: nat)

predicate MayWrite(last: Turn, tab: nat, seen: nat, stored: nat) {
  last.tab == tab || seen == last.number || (seen == stored && last.isOld)
}

ghost predicate Init(w: World) {
  w == World(map[], Turn(0, 0, false), 0)
}

// A new tab, or an old one that is loaded again: what the old one knew is gone with it.
ghost predicate Load(w: World, v: World, tab: nat) {
  && tab != 0 && tab !in w.forms && tab != w.last.tab
  && v == w.(forms := w.forms[tab := Form(Idle, w.text, w.text)])
}

ghost predicate Send(w: World, v: World, tab: nat) {
  && tab in w.forms && w.forms[tab].step.Idle?
  && v == w.(forms := w.forms[tab := w.forms[tab].(step := Read(w.text, w.last))])
}

ghost predicate Take(w: World, v: World, tab: nat) {
  && tab in w.forms && w.forms[tab].step.Read?
  && var form := w.forms[tab];
     if MayWrite(form.step.last, tab, form.seen, form.step.stored) && w.last.number == form.step.last.number then
       v == w.(
         last := Turn(w.last.number + 1, tab, false),
         forms := w.forms[tab := form.(step := Taken(w.last.number + 1))])
     else
       v == w.(forms := w.forms[tab := form.(step := Idle)])
}

ghost predicate Write(w: World, v: World, tab: nat, isHeard: bool) {
  && tab in w.forms && w.forms[tab].step.Taken?
  && var form := w.forms[tab];
     var mine := form.step.mine;
     v == w.(
       text := mine,
       forms := w.forms[tab := Form(Idle, if isHeard then mine else form.seen, mine)])
}

ghost predicate BreakOff(w: World, v: World, tab: nat) {
  && tab in w.forms && w.forms[tab].step.Taken?
  && v == w.(forms := w.forms[tab := w.forms[tab].(step := Idle)])
}

// The lease is over, and with it whatever was under way.
ghost predicate Wait(w: World, v: World) {
  && (forall tab :: tab in w.forms ==> w.forms[tab].step.Idle?)
  && v == w.(last := w.last.(isOld := true))
}

ghost predicate Next(w: World, v: World) {
  || (exists tab :: Load(w, v, tab))
  || (exists tab :: Send(w, v, tab))
  || (exists tab :: Take(w, v, tab))
  || (exists tab, isHeard :: Write(w, v, tab, isHeard))
  || (exists tab :: BreakOff(w, v, tab))
  || Wait(w, v)
}

// Whoever is about to write knows the text it writes over.
ghost predicate NothingIsLost(w: World) {
  forall tab :: tab in w.forms && w.forms[tab].step.Taken? && w.forms[tab].step.mine == w.last.number
    ==> w.forms[tab].knows == w.text
}

ghost predicate OnlyTheLastTurnIsWritten(w: World) {
  forall tab :: tab in w.forms && w.forms[tab].step.Taken? ==> w.forms[tab].step.mine == w.last.number
}

ghost predicate Inv(w: World) {
  && w.text <= w.last.number
  && NothingIsLost(w)
  && OnlyTheLastTurnIsWritten(w)
  // While a turn is under way it is fresh, and it is the last.
  && (forall tab :: tab in w.forms && w.forms[tab].step.Taken? ==> w.last.tab == tab && !w.last.isOld && w.text < w.last.number)
  && (forall tab :: tab in w.forms ==> w.forms[tab].seen <= w.forms[tab].knows <= w.text)
  // The tab that wrote last knows what is there.
  && (w.last.tab in w.forms ==> w.forms[w.last.tab].knows == w.text)
  // What a save has read is no newer than what is there, and tells the truth if nobody came since.
  && (forall tab :: tab in w.forms && w.forms[tab].step.Read? ==>
        var read := w.forms[tab].step;
        && read.stored <= w.text && read.last.number <= w.last.number
        && (read.last.number == w.last.number ==> read.last.tab == w.last.tab && (read.last.isOld ==> w.last.isOld && read.stored == w.text)))
}

lemma Holds(w: World, v: World)
  requires Init(w) || (Inv(v) && Next(v, w))
  ensures Inv(w)
{}

// However many tabs there are, and however often they save.
lemma NothingIsEverLost(run: nat -> World, n: nat)
  requires Init(run(0)) && forall i: nat :: Next(run(i), run(i + 1))
  ensures NothingIsLost(run(n)) && OnlyTheLastTurnIsWritten(run(n))
{
  Always(run, n);
}

lemma Always(run: nat -> World, n: nat)
  requires Init(run(0)) && forall i: nat :: Next(run(i), run(i + 1))
  ensures Inv(run(n))
{
  if n == 0 {
    Holds(run(0), run(0));
  } else {
    Always(run, n - 1);
    Holds(run(n), run(n - 1));
  }
}

// Nobody is locked out: a page that is loaded again can save once the lease is over.
lemma OneCanAlwaysGoOn(w: World, v: World, tab: nat)
  requires Inv(w) && w.last.isOld && Load(w, v, tab)
  ensures MayWrite(v.last, tab, v.forms[tab].seen, v.text)
{}
