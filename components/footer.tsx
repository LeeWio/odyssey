"use client";

import { Button, Link, Popover, toast } from "@heroui/react";
import { ChevronUp, FileText, Globe, LogoGithub } from "@/components/icons/gravity";
import { useMounted } from "@mantine/hooks";
import { motion, useInView } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { NewsletterSubscribeForm } from "@/features/newsletter/newsletter-subscribe-form";
import { useReducedMotionPreference } from "@/hooks/use-reduced-motion-preference";
import { FooterArtwork } from "./footer/footer-artwork";
import { ModeSwitch } from "./theme-switch";

const email = "just.vireo@gmail.com";
const github = "https://github.com/LeeWio";
const socialLinks = [
  { label: "GitHub", href: github, icon: LogoGithub },
  { label: "X", href: "https://x.com/lwi1817612?s=11", icon: XIcon },
] as const;
const footerColumns = [
  {
    title: "reading",
    links: [
      { href: "/chronicle", label: "chronicle" },
      { href: "/moments", label: "moments" },
      { href: "/projects", label: "projects" },
    ],
    action: { href: "/chronicle", label: "read" },
  },
  {
    title: "around",
    links: [
      { href: "/universe", label: "universe" },
      { href: "/links", label: "links" },
      { href: "/guestbook", label: "guestbook" },
    ],
    action: { href: "/guestbook", label: "sayHi" },
  },
] as const;
const ease = [0.22, 1, 0.36, 1] as const;
const revealFocus =
  "focus-within:translate-y-0! focus-within:opacity-100! focus-within:blur-none! motion-reduce:translate-y-0! motion-reduce:opacity-100! motion-reduce:blur-none!";
const posterLink =
  "font-normal text-inherit decoration-current hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";
const posterIcon =
  "grid size-[max(40px,4.15cqmin)] place-items-center rounded-full text-accent-foreground hover:bg-accent-hover data-[pressed=true]:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-foreground";
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Shanghai",
});

function XIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-5-7.4L5.4 22H2.3l7.4-8.5L2 2h6.4l4.5 6.7L18.9 2ZM17.8 20h1.7L7.5 3.9H5.7L17.8 20Z" />
    </svg>
  );
}

function FooterClock({ reduced }: { reduced: boolean }) {
  const [time, setTime] = useState("--:--");
  useEffect(() => {
    const update = () => setTime(clock.format(new Date()));
    update();
    const timer = window.setInterval(update, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const [hour, minute] = time.split(":");

  return (
    <time className="tabular-nums" dateTime={time === "--:--" ? undefined : time}>
      <span className="sr-only">UTC+8 {time}</span>
      <span aria-hidden="true">
        UTC+8 {hour}
        <motion.span
          animate={{ opacity: reduced ? 1 : [1, 1, 0.2, 0.2, 1] }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 2, times: [0, 0.499, 0.5, 0.999, 1], repeat: Infinity }
          }
        >
          :
        </motion.span>
        {minute}
      </span>
    </time>
  );
}

export function Footer() {
  const t = useTranslations("Footer");
  const rootRef = useRef<HTMLElement>(null);
  const inView = useInView(rootRef, { amount: 0.18, once: true });
  const reduced = useReducedMotionPreference();
  const mounted = useMounted();
  const visible = { opacity: 1, y: 0, filter: "blur(0px)" };

  const reveal = (index: number, paper = false) => ({
    initial: { opacity: 0, y: paper ? 18 : 10, filter: "blur(6px)" },
    animate: inView || reduced ? visible : undefined,
    transition: reduced
      ? { duration: 0 }
      : { duration: paper ? 0.9 : 0.7, delay: paper ? 1.59 + index * 0.07 : index * 0.045, ease },
  });

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      toast.success(t("copied", { name: t("email") }));
    } catch {
      toast.danger(t("copyFailed", { name: t("email") }), { description: email });
    }
  }

  return (
    <footer
      ref={rootRef}
      data-hydrated={mounted}
      className="bg-background text-accent-foreground [container-type:size] relative isolate h-[clamp(670px,65vw,1160px)] w-full overflow-clip font-[family-name:Arial,Helvetica,sans-serif] text-[max(14px,1.85cqmin)] antialiased max-[620px]:h-[760px]"
    >
      <motion.div
        {...reveal(0)}
        className={`absolute inset-x-[10.3%] top-[8.35%] z-20 grid grid-cols-[1fr_auto_1fr] items-center @max-[620px]:inset-x-[5.5%] @max-[620px]:top-[8.5%] ${revealFocus}`}
      >
        <div className="flex items-center gap-[.65cqmin]">
          <Button
            aria-label={t("backToTop")}
            isIconOnly
            variant="ghost"
            onPress={() => window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" })}
            className={`${posterIcon} mr-1 p-0 [&_svg]:size-[max(20px,2.65cqmin)]`}
          >
            <ChevronUp aria-hidden="true" />
          </Button>
          {socialLinks.map(({ label, href, icon: SocialIcon }) => (
            <Link
              key={label}
              aria-label={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={posterIcon}
            >
              <SocialIcon className="size-[max(18px,2.6cqmin)]" aria-hidden="true" />
            </Link>
          ))}
        </div>
        <Link
          aria-label={t("home")}
          href="/"
          className={`${posterLink} text-[max(28px,4cqmin)] leading-none font-semibold tracking-[-.055em] no-underline! @max-[340px]:text-[26px]`}
        >
          od.
        </Link>
        <Button
          aria-label={t("copyEmail", { email })}
          variant="ghost"
          onPress={copyEmail}
          className="text-accent-foreground hover:bg-accent-hover data-[pressed=true]:bg-accent-hover focus-visible:outline-accent-foreground min-h-10 min-w-10 justify-self-end bg-transparent px-2 text-[max(14px,1.85cqmin)] font-normal tracking-[.01em] focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-[max(20px,2.35cqmin)]"
        >
          <span className="@max-[760px]:hidden">{email}</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M13.5 4.5H7A2.5 2.5 0 0 0 4.5 7v10A2.5 2.5 0 0 0 7 19.5h10a2.5 2.5 0 0 0 2.5-2.5v-6.5" />
            <circle cx="18.5" cy="5.5" r="2.3" />
          </svg>
        </Button>
      </motion.div>

      <motion.div
        {...reveal(3)}
        className={`absolute top-[15%] left-1/2 z-20 grid w-[max(275px,41.15cqmin)] -translate-x-1/2 justify-items-center gap-[max(12px,1.55cqmin)] @max-[620px]:top-[15.5%] @max-[620px]:w-[min(84cqw,350px)] ${revealFocus}`}
      >
        <p className="text-center text-[max(14px,1.85cqmin)]">{t("newsletterTitle")}</p>
        <NewsletterSubscribeForm variant="footer" />
      </motion.div>

      <motion.div
        {...reveal(4)}
        className="pointer-events-none absolute inset-x-0 top-[22.3%] z-10 -translate-y-1/2 text-[max(14px,1.85cqmin)] tracking-[.045em] uppercase @max-[760px]:hidden"
      >
        <span className="absolute left-[24%] -translate-x-1/2 -translate-y-1/2">Vol. 2026</span>
        <span className="absolute left-[76%] -translate-x-1/2 -translate-y-1/2">
          <FooterClock reduced={reduced || !inView} />
        </span>
      </motion.div>

      <motion.div
        {...reveal(5)}
        className={`absolute top-[30.55%] left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap @max-[620px]:top-[29%] ${revealFocus}`}
      >
        <Link
          href={`mailto:${email}`}
          className={`${posterLink} gap-[.6em] text-[max(16px,2.25cqmin)]`}
        >
          <span
            aria-hidden="true"
            className="relative size-[.53em] shrink-0 rounded-full bg-current after:absolute after:inset-0 after:rounded-full after:bg-current motion-safe:after:animate-ping"
          />
          {t("contact")}
        </Link>
      </motion.div>
      <motion.div
        {...reveal(6)}
        aria-hidden="true"
        className="pointer-events-none absolute top-[35.3%] left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 @max-[620px]:top-[34%]"
      >
        <svg viewBox="0 0 24 24" className="size-[max(16px,2.2cqmin)]">
          <path
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
            d="m12 1.8 2.23 1.87 2.88-.52 1 2.74 2.74 1-.52 2.88 1.87 2.23-1.87 2.23.52 2.88-2.74 1-1 2.74-2.88-.52L12 22.2l-2.23-1.87-2.88.52-1-2.74-2.74-1 .52-2.88L1.8 12l1.87-2.23-.52-2.88 2.74-1 1-2.74 2.88.52Z"
          />
          <path
            d="m8.3 12.2 2.5 2.5 5-5.2"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </motion.div>

      {footerColumns.map(({ title, links, action }, index) => (
        <motion.nav
          key={title}
          {...reveal(6 + index)}
          aria-label={t(title)}
          className={`absolute top-[27.4%] z-10 grid gap-[max(6px,.85cqmin)] text-[max(14px,1.85cqmin)] @max-[620px]:top-[37%] ${index === 0 ? "left-[13.55%] justify-items-start @max-[620px]:left-[7%]" : "right-[13.55%] justify-items-end text-right @max-[620px]:right-[7%]"} ${revealFocus}`}
        >
          <p
            className={`mb-[.55cqmin] flex items-center gap-[1em] ${index === 1 ? "flex-row-reverse" : ""}`}
          >
            {t(title)}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-[1.1em]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            >
              <path d="M3 12c3-6 6 6 9 0s6 6 9 0" />
            </svg>
          </p>
          <ul className={`grid gap-[max(5px,.8cqmin)] ${index === 1 ? "justify-items-end" : ""}`}>
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={`${posterLink} @max-[620px]:py-[2px]`}>
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={action.href}
            className={`${posterLink} mt-[max(7px,1.3cqmin)] text-[max(25px,4.6cqmin)] leading-none tracking-[-.025em] underline decoration-[.045em] underline-offset-[.13em] hover:underline-offset-[.20em]`}
          >
            {t(action.label)}
          </Link>
        </motion.nav>
      ))}

      <FooterArtwork rootRef={rootRef} inView={inView} reduced={reduced} pinLabel={t("repin")} />

      <motion.div
        {...reveal(0, true)}
        className={`text-surface-foreground absolute top-[67.65%] left-1/2 z-10 grid -translate-x-1/2 justify-items-center @max-[620px]:top-[69.6%] ${revealFocus}`}
      >
        <div className="flex w-full items-center justify-between gap-[max(10px,2cqmin)] px-[.35em] text-[max(16px,2.6cqmin)] tracking-[-.03em]">
          <span>Odyssey</span>
          <Popover>
            <Button
              isIconOnly
              variant="secondary"
              aria-label={t("appearance")}
              className="h-[max(28px,2.95cqmin)] w-[max(36px,5.55cqmin)] gap-[.22em] p-0 text-[max(12px,1.6cqmin)]"
            >
              {[0, 1, 2].map((dot) => (
                <motion.span
                  aria-hidden="true"
                  key={dot}
                  className="size-[.38em] rounded-full bg-current opacity-45"
                  animate={inView && !reduced ? { y: [0, -2.5, 0] } : { y: 0 }}
                  transition={{
                    duration: 1.35,
                    delay: 1.65 + dot * 0.15,
                    repeat: inView && !reduced ? Infinity : 0,
                    repeatDelay: 0.65,
                  }}
                />
              ))}
            </Button>
            <Popover.Content placement="top">
              <Popover.Dialog aria-label={t("appearance")}>
                <ModeSwitch size="sm" variant="default" />
              </Popover.Dialog>
            </Popover.Content>
          </Popover>
        </div>
        <Link
          aria-label={t("home")}
          href="/"
          className="group/word mt-[.4cqmin] overflow-hidden rounded-none pb-[.14em] text-[clamp(64px,12.4cqmin,145px)] leading-[.98] font-semibold tracking-[-.065em] text-inherit no-underline! @max-[620px]:text-[clamp(60px,19cqw,92px)]"
        >
          <motion.span
            initial={{ y: "120%" }}
            animate={inView || reduced ? { y: 0 } : undefined}
            transition={reduced ? { duration: 0 } : { duration: 0.85, delay: 1.7, ease }}
            className="relative block px-[.045em] group-focus-visible/word:translate-y-0! after:absolute after:right-[.06em] after:-bottom-[.035em] after:left-[.04em] after:h-[.045em] after:bg-current group-hover/word:after:h-[.07em] focus-visible:translate-y-0! motion-reduce:translate-y-0!"
          >
            od.
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={inView || reduced ? { scaleX: 1 } : undefined}
              transition={reduced ? { duration: 0 } : { duration: 0.72, delay: 2.03, ease }}
              className="absolute right-[.06em] -bottom-[.035em] left-[.04em] h-[.045em] origin-left bg-current group-hover/word:h-[.07em] group-focus-visible/word:scale-x-100! motion-reduce:scale-x-100!"
            />
          </motion.span>
        </Link>
      </motion.div>

      {[
        { label: t("rss"), href: "/rss.xml", icon: Globe },
        { label: t("about"), href: "/about", icon: FileText },
      ].map(({ label, href, icon: PaperIcon }, index) => (
        <motion.div
          key={href}
          {...reveal(1 + index, true)}
          className={`text-surface-foreground absolute top-[76.3%] z-10 -translate-x-1/2 @max-[620px]:top-[82.5%] ${index === 0 ? "left-[29.3%] @max-[620px]:left-[15%]" : "left-[71.8%] @max-[620px]:left-[85%]"} ${revealFocus}`}
        >
          <Link
            href={href}
            className={`group/side ${posterLink} flex-col gap-[max(7px,1.85cqmin)] text-[max(14px,2.1cqmin)]`}
          >
            {label}
            <PaperIcon
              className="size-[1.15em] motion-safe:transition-transform motion-safe:group-hover/side:-translate-y-0.5 motion-safe:group-hover/side:-rotate-[8deg]"
              aria-hidden="true"
            />
          </Link>
        </motion.div>
      ))}

      <motion.div
        {...reveal(3, true)}
        className={`text-surface-foreground absolute inset-x-[14.55%] bottom-[4.45%] z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-[max(14px,1.85cqmin)] @max-[760px]:inset-x-[6%] @max-[620px]:bottom-[2.4%] @max-[620px]:grid-cols-2 @max-[620px]:gap-x-2 @max-[620px]:gap-y-2 ${revealFocus}`}
      >
        <span>© 2026 Odyssey</span>
        <div className="text-muted grid justify-items-center gap-0.5 text-center text-[max(10px,1.25cqmin)] @max-[620px]:col-span-2 @max-[620px]:row-start-2">
          <Link
            className={posterLink}
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
          >
            鄂ICP备2026038770号-1
          </Link>
          <Link
            className={posterLink}
            href="https://beian.mps.gov.cn/#/query/webSearch?code=44030002016102"
            target="_blank"
            rel="noopener noreferrer"
          >
            粤公网安备44030002016102号
          </Link>
        </div>
        <Link
          className={`${posterLink} justify-self-end`}
          href={github}
          target="_blank"
          rel="noopener noreferrer"
        >
          @LeeWio
        </Link>
      </motion.div>
    </footer>
  );
}
