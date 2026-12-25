/* The messages shown on /practice, where Adrian goes through everything as a made-up cleaner.
   They're the real words from the real message code, filled in for someone who doesn't exist. Nothing here reads or changes a record, and nothing is sent. */
import { json } from "./worker.js";
import { letterFor } from "./need.js";
import { readyLetter } from "./ready.js";
import { monday, weekLetter } from "./week.js";
import { plusDays } from "./rtw.js";
import { offerLetter } from "./app.js";
import { MSGS } from "./news.js";

const add = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
export function practiceMail(site, lang) {
  const l = lang === "ro" ? "ro" : "en", at = p => `${site}/${p}?c=practice`, day = add(monday(plusDays(0)), 9), job = { pname: "Seaview Flat", date: day, checkout_time: "11:00", next_checkin: "same day" }, [title, text] = MSGS.c_day[l]({ ...job, date: plusDays(1) }), wk = weekLetter({ first: "Maria", week: add(monday(plusDays(0)), 7), days: ["mon", "wed", "fri"], link: at("week") }, l);
  return {
    need: letterFor({ first: "Maria", need: ["insp", "hourly", "kit", "refs"], refs: 0, link: at("finish") }, l),
    ready: readyLetter({ first: "Maria", email: "maria@example.com", link: `${site}/practice-app#crew` }, l),
    offer: offerLetter("offered", job, at("job"), l),
    day: { title, text: `${text}\n\n${site}/practice-app#job-1` },
    week: { title: wk.title, text: wk.text }
  };
}
export const practiceApi = (env, url) => json({ ok: true, mail: practiceMail(env.SITE_URL, url.searchParams.get("l")) });
