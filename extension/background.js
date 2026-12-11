// Daily check against the last snapshot saved by the content script.
// It cannot fetch from the portal itself (login required).
// Scripts are imported up front: importScripts is only reliable while the worker starts.
importScripts("calc.js", "calendar.js", "plan.js");

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // A fresh install opens the bundled welcome page once (how to start, who makes it, how to chip in). Updates don't.
  if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  // When it was installed, for the popup's review ask (2 days, 1 week, 2 weeks after). Someone updating from before 1.0.4 counts from now.
  chrome.storage.local.get({ installedAt: null }, (d) => { if (!d.installedAt) chrome.storage.local.set({ installedAt: Date.now() }); });
  // Only when there isn't one: re-creating it on every update (and every reload while developing) fired the alert a minute later each time.
  chrome.alarms.get("daily-check", (al) => { if (!al) chrome.alarms.create("daily-check", { periodInMinutes: 24 * 60, delayInMinutes: 1 }); });
  // Timetables saved before 0.5.0 could keep weekdays from an older semester. Drop them once; the tour asks for a fresh one.
  chrome.storage.local.get({ ttSchema: 0 }, (d) => {
    if (d.ttSchema >= 2) return;
    chrome.storage.local.remove(["timetable", "timetableSavedAt"], () => chrome.storage.local.set({ ttSchema: 2 }));
  });
});

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name !== "daily-check") return;
  chrome.storage.local.get({ threshold: 75, snapshots: {}, latest: null, adjust: {}, excused: {}, alerts: true, timetable: null, medBeforeMse: true, absentList: null }, (d) => {
    if (d.alerts === false) return; // turned off in the popup settings
    const snap = d.snapshots[d.latest];
    // The saved all-courses absent list, by course, when it is this semester's. Hours the portal itself labels co-curricular or medical
    // count as soon as the absent pages record them (reconcileMarks); until the student opens those pages again, count them here too,
    // so a co-curricular hour the portal already knows about can't raise a detain alert (issue #7).
    const list = snap && d.absentList?.sem === d.latest ? d.absentList.rows || [] : [];
    const keyOf = (r) => (r.code && r.code.toUpperCase() !== "N/A" ? r.code : r.name); // the same as content.js absKey
    const exc = { ...(d.excused[d.latest] || {}) };
    for (const r of list) {
      const key = keyOf(r), c = snap.courses.find((x) => (x.code || x.name) === key);
      if (!c || r.kind === "abs" || !r.kind) continue;
      const k = `${r.date}|${r.period}`, rec = exc[key] || { rows: [], baseAbsent: c.absent ?? undefined };
      if (rec.rows.some((x) => x.k === k)) continue;
      exc[key] = { ...rec, rows: [...rec.rows, { k, h: r.h, s: r.kind, p: true }] };
    }
    const eff = snap ? Calc.actual(snap, d.adjust[d.latest], exc, { medInCourse: Plan.medInCourse(d.medBeforeMse) }) : null; // your actual attendance, the same numbers as the drawer
    if (snap) snap.courses = eff.courses;
    let title = "Attendance check";
    let message;
    if (!snap) {
      message = "No attendance data yet. Open the CUE attendance page once.";
    } else {
      const low = snap.courses.filter((c) => (c.attended / c.scheduled) * 100 < Plan.minOf(d.threshold));
      const ageDays = (Date.now() - snap.syncedAt) / 86400000;
      if (low.length) {
        const detained = low.filter((c) => (c.attended / c.scheduled) * 100 < Calc.DETAIN).length; // the university's detain line
        // A notification is no place for the joke tag: it read as a verdict and scared people (issue #7). Say the number plainly.
        title = detained ? `Below 75% in ${detained} course${detained > 1 ? "s" : ""}` : `Low attendance in ${low.length} course${low.length > 1 ? "s" : ""}`;
        message = low.map((c) => `${c.code || c.name} ${((c.attended / c.scheduled) * 100).toFixed(0)}%`).join(", ");
        // Absent hours in those courses that nobody has marked yet: some may be co-curricular or medical the portal hasn't labelled.
        const lowKeys = new Set(low.map((c) => c.code || c.name));
        const unmarked = list.filter((r) => lowKeys.has(keyOf(r)) && (!r.kind || r.kind === "abs") && !(exc[keyOf(r)]?.rows || []).some((x) => x.k === `${r.date}|${r.period}`))
          .reduce((n, r) => n + (r.h || 1), 0);
        if (unmarked) message += `. ${unmarked}h absent not marked yet: if any were co-curricular or medical, mark them C or M on Absence Details and they count`;
      } else if (ageDays > Calc.STALE_DAYS) {
        message = `Data is ${Math.floor(ageDays)} days old. Open the CUE attendance page to refresh.`;
      }
      if (low.length && ageDays > Calc.STALE_DAYS) message += ` (data is ${Math.floor(ageDays)} days old: open CUE attendance to refresh)`;
      // MSE needs 75%: warn about courses that can't get there or have no spare classes left.
      const risks = d.timetable ? Plan.mseRisks({ eff, tt: d.timetable, from: Cal.addDays(Cal.day0(), 1) }) : [];
      if (risks.length) {
        const names = (st) => risks.filter((r) => r.state === st).map((r) => r.code || r.name).join(", ");
        const parts = [names("out") && `out of reach: ${names("out")}`, names("zero") && `no spare classes: ${names("zero")}`].filter(Boolean);
        if (message) message += ` · MSE: ${parts.join(" · ")}`;
        else { title = "MSE attendance risk"; message = parts.join(" · "); }
      }
      if (!message) return;
    }
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title,
      message,
    });
  });
});
