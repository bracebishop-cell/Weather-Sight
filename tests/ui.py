"""Exercise the shipped module in Chromium with deterministic HA state fixtures."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import runpy

root = Path("custom_components/weather_sight")
ids = runpy.run_path(str(root / "const.py"))["SOURCES"] | {
    "live":"sensor.test_live","quality":"sensor.test_quality","report":"sensor.test_report","feedback":"select.test_rating","recording":"switch.test_session",
    "outlook": "sensor.weather_sight_six_hour_outlook"
}
with sync_playwright() as api:
    browser = api.chromium.launch(
        executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
    )
    page = browser.new_page(has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))

    def route(r):
        path = r.request.url.split("?")[0].split("fixture/")[1]
        if not path:
            r.fulfill(
                content_type="text/html",
                body='<style>body{margin:0;color-scheme:dark;height:100vh;font-family:system-ui}</style><weather-sight-panel></weather-sight-panel><script type="module" src="/frontend/panel.js"></script>',
            )
        else:
            r.fulfill(path=root / path.replace("weather_sight_brand", "brand"))

    page.route("**/*", route)
    page.goto("http://fixture/")
    if os.getenv("MDI_FIXTURE"):
        import json, re
        raw = Path(os.environ["MDI_FIXTURE"]).read_text()
        paths = dict(re.findall(r'export var (mdi\w+) = "([^"]+)";', raw))
        page.evaluate("""paths=>{
        customElements.define('ha-icon',class extends HTMLElement{
            connectedCallback(){
                const key=this.getAttribute("icon").replace(/[:-](.)/g,(_,s)=>s.toUpperCase())
                this.innerHTML='<svg width="var(--mdc-icon-size)" style="width:var(--mdc-icon-size);height:var(--mdc-icon-size)" viewBox="0 0 24 24"><path fill="currentColor" d="'+paths[key]+'"/></svg>'
            }
        })
        customElements.define('ha-menu-button',class extends HTMLElement{
            connectedCallback(){this.style.cssText='display:grid;place-items:center;width:44px';this.innerHTML='<ha-icon icon="mdi:menu"></ha-icon>'}
        })
        }""",paths)
    page.evaluate(
        """ids=>{
    window.panel=document.querySelector('weather-sight-panel')
    const now=Date.now(), states={}
    const add=(k,state,unit='',attrs={})=>states[ids[k]]={state:String(state),last_updated:new Date(now).toISOString(),attributes:{unit_of_measurement:unit,...attrs}}
    for(const k of ['high_temperature','high_heat_index','high_humidity','rapid'])add(k,'off')
    add('status','on');add('weather','partlycloudy','',{temperature_unit:'°C',dew_point:15})
    add('outlook','Clear','',{checked:new Date(now).toISOString(),rain:false,thunder:false})
    add('sun','above_horizon','',{next_rising:new Date(now+54000000),next_setting:new Date(now+8000000)})
    add('moon','waxing_crescent')
    add('outdoor_temperature',24.2,'°C');add('aht20_temperature',26.3,'°C');add('relative_humidity',56,'%');add('dew_point',17,'°C')
    add('sea_level_pressure',1017.3,'hPa');add('pressure_change_3h',0.3,'hPa');add('pressure_tendency','Steady');add('pressure_forecast','Fine weather')
    add('live',55.65,'pts',{low:18,high:22,temperature:26.3,dew:17,humidity:56});add('quality',63.18,'pts',{quality:'Good',coverage:98,minutes:60,conditions:'45.00 min above target'});add('recording','off');add('feedback','Good')
    add('report',71,'pts',{quality:'Good',estimate:69.91,start:now/1000-30000,end:now/1000-1000,coverage:98,conditions:'38.00 min humid',weakest_factor:'Humidity',avg_temperature:21,avg_dew_point:15,avg_humidity:68,temperature_points:36,dew_point_points:17,humidity_points:6,stability_points:12,recent:[{end:now/1000-1000,estimate:69.91,feedback:'Good'}],pattern:'Collecting feedback.'})
    add('room_comfort','Humid');add('sleep_comfort_rating','Fair');add('ideal_low',18,'°C');add('ideal_high',22,'°C')
    add('sleep_comfort_score',55,'pts');add('last_night_sleep_score',71,'pts');add('sleep_rating_value',2);add('wifi_signal',-59,'dBm')
    add('wet_bulb_temperature',20.2,'°C');add('absolute_humidity',13.9,'g/m³');add('heat_index',27.3,'°C')
    add('atmospheric_pressure',1011.9,'hPa');add('sea_level_pressure_24h_high',1019,'hPa');add('sea_level_pressure_24h_low',1014,'hPa')
    add('uptime',9360,'s');add('last_restart','2 hours ago');add('ip_address','192.0.2.42')
    add('high_temperature','on')
    window.loadCardHelpers=async()=>({createCardElement(){return document.createElement('div')}})
    window.subs=0
    const connection={subscribeMessage:async(cb,msg)=>{
      if(msg.type!=='weather/subscribe_forecast'||msg.forecast_type!=='daily')throw Error('Forecast request')
      window.subs++
      cb({forecast:['sunny','cloudy','rainy','rainy','cloudy'].map((condition,i)=>({condition,datetime:new Date(now+i*86400000).toISOString(),temperature:[35.4,27,22.6,26.2,27.9][i],templow:[24.6,20.6,19.3,19.9,21.4][i]}))})
      return ()=>{window.subs--}
    }}
    window.spans=[]
    window.h={connection,config:{time_zone:'Africa/Johannesburg'},user:{is_admin:true},states,callApi:async(m,url)=>{
    const q=new URL('http://fixture/'+url),id=q.searchParams.get('filter_entity_id'),end=Date.parse(q.searchParams.get('end_time')),start=Date.parse(q.pathname.split('/').pop())
    spans.push((end-start)/3600000)
    return [Array.from({length:1441},(_,i)=>({...states[id],state:String(+states[id].state+Math.sin(i/110)*1.9+Math.sin(i/32)*.35),last_updated:new Date(start+(end-start)*i/1440).toISOString()}))]
    }}
    panel.panel={config:{sources:ids,version:'0.4.0'}};panel.hass=h
    }""",
        ids,
    )
    for w in (1280, 768, 375, 320, 390):
        if w == 390:
            page.evaluate("panel.hass={...h,themes:{darkMode:false}}")
            page.emulate_media(reduced_motion="reduce")
        page.set_viewport_size({"width": w, "height": 950})
        for i in range(5):
            page.locator("nav button").nth(i).click()
            page.wait_for_timeout(80)
            assert page.locator('nav button[aria-pressed="true"]').get_attribute('aria-label') == ['Overview','Indoor','Barometer','History','Device'][i]
            assert page.locator("section").evaluate_all("items=>items.every(s=>s.scrollWidth<=s.clientWidth+1)"), (w,i)
            if i==1:
                assert "63.18" in page.locator(".sleep").inner_text()
                assert "69.91" in page.locator(".summarycard").inner_text()
                assert page.locator("[data-slot=recording]").count()==1
                assert page.locator("[data-slot=rating]").count()==1
            if i==0:
                assert page.locator("header img").is_visible()
                assert page.locator("header img").evaluate("img=>img.naturalWidth>0")
                assert "27.00°" in page.locator(".daily").inner_text()
                assert "56.00 %" in page.locator("main").inner_text()
            assert page.evaluate("subs") == int(i==0)
            if w in (375,390) and os.getenv("MDI_FIXTURE"):
                page.screenshot(path=f"/tmp/wx{w}-{i}.png")
            assert page.locator("section").count() >= 3, errors
            assert page.evaluate("panel.scrollWidth<=panel.clientWidth"), w
            if w == 1280 and i == 0 and os.getenv("MDI_FIXTURE"):
                page.wait_for_timeout(500)
                page.screenshot(path="assets/screenshots/overview.png")
    assert set(page.evaluate("spans")) == {24, 48, 168}
    page.evaluate("panel.hass={...h,states:{}}")
    page.locator("nav button").first.click()
    assert "Incomplete data" in page.locator("main").inner_text()
    page.evaluate("panel.hass=h")
    assert "All clear" in page.locator("main").inner_text()
    page.locator("#more").click()
    assert page.locator("#info").is_visible()
    page.locator("#more").click()
    assert not page.locator("#info").is_visible()
    page.evaluate("""ids=>{
      const states={...h.states}
      for(const [key,val] of Object.entries({outdoor_temperature:'37.3125',aht20_temperature:'36.5848541259766',relative_humidity:'61.1194610595703'})){
        const id=ids[key];states[id]={...states[id],state:val}
      }
      panel.hass={...h,states}
    }""",ids)
    assert page.locator('.mini strong').all_text_contents()==['37.31 °C','36.58 °C','61.12 %']
    assert page.locator('.legend strong').all_text_contents()==['36.58 °C','37.31 °C']
    page.evaluate("""()=>{
      window.eventsSeen=0
      window.popups=[]
      window.addEventListener('location-changed',()=>eventsSeen++)
      window.addEventListener('hass-more-info',e=>{
        if(e.bubbles && e.composed)popups.push(e.detail.entityId)
      })
    }""")
    targets = [
        (".tile[data-history=quality]", ["quality"]),
        (".mini .spark", ["outdoor_temperature"]),
        (".pair .mini strong", ["aht20_temperature"]),
        (".pair .mini:last-child", ["relative_humidity"]),
        (".watch h2", ["pressure_forecast"]),
        (".watch .change", ["pressure_change_3h"]),
        (".watch .chip", ["pressure_change_3h"]),
        (".watch .chip:last-child", ["outlook"]),
        (".watch h3", ["outlook"]),
        (".daily > div", ["weather"]),
        (".chart .plot", ["aht20_temperature","outdoor_temperature"]),
        (".legend > div:first-child", ["aht20_temperature"]),
        (".legend > div:last-child", ["outdoor_temperature"]),
        (".notice aside", ["high_temperature"]),
    ]
    for selector, keys in targets:
        target = page.locator(selector).first
        before = page.evaluate("popups.length")
        target.tap(timeout=4000)
        if len(keys) == 1:
            assert page.evaluate("popups.length") == before + 1, selector
            assert page.evaluate("popups.at(-1)") == ids[keys[0]], selector
            assert page.evaluate("location.pathname") == "/"
        else:
            assert page.evaluate("popups.length") == before
            assert page.evaluate("location.pathname") == "/history"
            assert page.evaluate("new URLSearchParams(location.search).get('entity_id')") == ",".join(ids[k] for k in keys)
            assert page.evaluate("new URLSearchParams(location.search).get('back')") == "1"
            page.evaluate("history.replaceState(null,'','/')")
    assert page.evaluate("eventsSeen") == 1
    first = page.locator(".mini").first
    assert first.get_attribute("aria-haspopup") == "dialog"
    for key in ("Enter", "Space"):
        before = page.evaluate("popups.length")
        first.press(key)
        assert page.evaluate("popups.length") == before + 1
        assert page.evaluate("popups.at(-1)") == ids["outdoor_temperature"]
    assert page.evaluate("eventsSeen") == 1
    page.evaluate("""ids=>{
      const states={...h.states,'sensor.alternate':h.states[ids.relative_humidity]}
      panel.hass={...h,states}
      panel.panel={config:{sources:{...ids,relative_humidity:'sensor.alternate',outdoor_temperature:''},version:'0.4.0'}}
    }""",ids)
    assert page.locator(".mini").first.get_attribute("role") is None
    page.locator(".pair .mini:last-child").click()
    assert page.evaluate("popups.at(-1)") == "sensor.alternate"
    assert page.evaluate("location.pathname") == "/"
    assert not errors, errors
    browser.close()
