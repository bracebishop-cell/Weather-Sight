"""Exercise the shipped module in Chromium with deterministic HA state fixtures."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright
import runpy

root = Path("custom_components/weather_sight")
ids = runpy.run_path(str(root / "const.py"))["SOURCES"] | {
    "outlook": "sensor.weather_sight_six_hour_outlook"
}
with sync_playwright() as api:
    browser = api.chromium.launch(
        executable_path=os.getenv("CHROME"), args=["--no-sandbox"]
    )
    page = browser.new_page()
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
    add('room_comfort','Humid');add('sleep_comfort_rating','Fair');add('ideal_low',18,'°C');add('ideal_high',22,'°C')
    add('sleep_comfort_score',55,'pts');add('last_night_sleep_score',71,'pts');add('sleep_rating_value',2);add('wifi_signal',-59,'dBm')
    window.loadCardHelpers=async()=>({createCardElement(c){let el=document.createElement('div');el.textContent=c.type==='weather-forecast'?'Sample forecast  ·  25°   /   19°':'Sample controls';return el}})
    window.spans=[]
    window.h={config:{time_zone:'Africa/Johannesburg'},user:{is_admin:true},states,callApi:async(m,url)=>{
    const q=new URL('http://fixture/'+url),id=q.searchParams.get('filter_entity_id'),end=Date.parse(q.searchParams.get('end_time')),start=Date.parse(q.pathname.split('/').pop())
    spans.push((end-start)/3600000)
    return [Array.from({length:1441},(_,i)=>({...states[id],state:String(+states[id].state+Math.sin(i/110)*1.9+Math.sin(i/32)*.35),last_updated:new Date(start+(end-start)*i/1440).toISOString()}))]
    }}
    panel.panel={config:{sources:ids,version:'0.1.0'}};panel.hass=h
    }""",
        ids,
    )
    for w in (1280, 768, 375, 320):
        page.set_viewport_size({"width": w, "height": 950})
        for i in range(5):
            page.locator("nav button").nth(i).click()
            page.wait_for_timeout(80)
            assert page.locator("section").count() >= 3, errors
            assert page.evaluate("panel.scrollWidth<=panel.clientWidth"), w
            if w == 1280 and i == 0:
                page.wait_for_timeout(500)
                page.screenshot(path="assets/screenshots/overview.png")
    assert set(page.evaluate("spans")) == {24, 48, 168, 336}
    page.evaluate("panel.hass={...h,states:{}}")
    page.locator("nav button").first.click()
    assert "Incomplete data" in page.locator("main").inner_text()
    page.evaluate("panel.hass=h")
    assert "All clear" in page.locator("main").inner_text()
    assert not errors, errors
    browser.close()
