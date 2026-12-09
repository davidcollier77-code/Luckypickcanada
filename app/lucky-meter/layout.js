export const metadata = {
  title: "Daily Resonance Ritual | Discover Your Digital Energy | Lucky Pick Canada",
  description: "Awaken your Daily Resonance with Lucky Pick Canada. Pull once a day to reveal your unique digital energy reading in this fun, interactive experience.",
};

export default function DailyMeterLayout({ children }) {
  return (
    <>
      {/* The full experience owns the page while it is active. Record the
          browser's scroll-restoration preference before hydration, switch it
          to manual so a refresh cannot land halfway down, and start at the
          top. The original also goes into sessionStorage, so a Back or Forward
          traversal that leaves this history entry marked manual still lets a
          later visit restore the real original. The client hook restores the
          recorded value on leave. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{window.scrollTo(0,0)}catch(e){};try{var k='lucky-pick-lucky-meter-scroll-restoration',s=sessionStorage.getItem(k);window.__luckyMeterScrollRestoration=s||history.scrollRestoration;if(!s)sessionStorage.setItem(k,history.scrollRestoration);history.scrollRestoration='manual'}catch(e){}",
        }}
      />
      {children}
    </>
  );
}
