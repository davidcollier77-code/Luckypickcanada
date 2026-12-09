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
          top. The client hook restores the recorded value on leave. */}
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{window.scrollTo(0,0)}catch(e){};try{window.__luckyMeterScrollRestoration=history.scrollRestoration;history.scrollRestoration='manual'}catch(e){}",
        }}
      />
      {children}
    </>
  );
}
