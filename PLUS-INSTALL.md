# Daylight Calendar Plus (development preview)

Keep the existing Daylight resource installed. Download daylight-calendar-plus-card.js from this branch to /config/www/daylight-calendar-plus-card.js. Add /local/daylight-calendar-plus-card.js?v=1 as a JavaScript module under Settings > Dashboards > Resources. Refresh the browser.

Add a manual card. Copy your existing Daylight configuration under calendar (omit its type). Example:

```yaml
type: custom:daylight-calendar-plus-card
calendar:
  entities:
    - entity: calendar.family
    - entity: calendar.mealie_dinner
sidebar:
  position: right
  width: 30%
  default_panel: meals
  panels:
    - id: meals
      title: Meal Planner
      type: meal_planner
      config_entry_id: REPLACE_ME
      default_meal_type: dinner
      categories: [Chicken, Beef, Seafood, Pasta]
      calendar_entities: [calendar.mealie_dinner]
    - id: home
      title: Home
      type: cards
      cards:
        - type: weather-forecast
          entity: weather.home
```

Use actual calendar entities and preserve the exact configuration of your existing Daylight card. Install the official Mealie integration first. In Developer Tools > Actions select mealie.get_recipes and your instance, then switch to YAML to find config_entry_id. No API token belongs in dashboard YAML.

Category options are search terms, not a complete category API. Desktop drag and drop and tap recipe then date are experimental. Existing meals display through the Mealie calendar entity; refresh may be delayed. No existing-meal editing, native touch drag, images, visual editor or HACS package yet. Not tested against a live HA instance. To uninstall remove only the Plus dashboard card and its resource.
