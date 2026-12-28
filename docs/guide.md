# Planning a trip

[Project overview](../README.md) · [How routing works](architecture.md)

Set **Ready at** to the time you expect to reach the boarding point. Include the walk from your door. The planner starts at the stop you select. All times use Barcelona local time, and **+1** means the following calendar day.

## Compare journeys

| Option | What the planner optimizes |
| --- | --- |
| **Last departure** | Leave as late as possible while meeting your transfer buffer. |
| **Arrive first** | Reach the destination as early as possible from your ready time. |
| **More margin** | Take a direct ride or leave at least five additional minutes at every transfer after the walk and buffer. |

**More margin** appears when the last itinerary has a tight change and there is still a qualifying alternative. Moving the slider changes your ready time. **Extra buffer** applies separately to every transfer.

Expand **What if I miss** at a transfer. Pick how late you reach the boarding platform. The search starts on that platform after the missed departure and allows up to two further changes. It keeps your walking preferences, transport filters and buffer.

### Two examples in the demo

- Reset and select Friday 13 November 2026. Extra trains extend the last departure from Paral·lel by one hour compared with Thursday.
- Reset, select **Try two transfers** and move the time back to 22:50. Compare the three options. Choose **Arrive first** and try missing the first connection. On the last itinerary, the second transfer at Urquinaona requires a four-minute walk from 00:04 to 00:08. L4 leaves at 00:10 and reaches Ciutadella at 00:25.

## Barcelona stops and maps

Search by name, line or bus stop number. A bus stop has a separate ID for each direction. Check the destination sign on every leg. Modes needed at the endpoints remain enabled. Try **T2B → Marina** for a bus and metro trip or **Paral·lel → Sitges** for a rail connection when available.

**Stops near me** requests location permission when selected. The picker ranks up to 60 matching stops within 3 km by straight-line distance. The app clears the coordinates when you close the picker. You can always search by name.

The demo uses an offline diagram. In the Barcelona build, switch to **Street map** and spread two fingers to zoom in or pinch to zoom out. At zoom level 14 and above, the map also shows stops outside your itinerary for the enabled transport modes. Tap a dot and choose **From** or **To** to recalculate the trip. Choosing the opposite role for an existing endpoint reverses the trip.

The diagram works offline. Solid lines follow operator geometry. Colored dashes mark gaps where the app connects stops directly. Black dotted links represent walks. Check station entrances and street crossings yourself. If the browser lacks WebGL or tiles cannot load, use the diagram.

Opening the map sends tile requests to [OpenStreetMap](https://www.openstreetmap.org/copyright). The provider sees your IP address and the area you view.

## Read the live board

On a build with forecasts, open **TMB arrivals now** and select a boarding stop or the incoming line at a transfer. The board always shows the current time, even when you are planning a future trip. Refresh manually. Predictions expire after 60 seconds.

The app compares arrivals on the same line and toward the same destination within 15 minutes of the scheduled arrival. Several vehicles can match. The onward departure still uses the timetable. Orange means fewer than five minutes remain after the walk and buffer. An empty board does not establish that a service was cancelled.

## Favorites and offline use

Expand **Favorites** to save a stop or a route. Selecting a route runs a fresh search for your chosen date and time. Use × to delete it. The browser stores only stop IDs. Lists are separate for the demo and Barcelona, and for each browser, device and site address. A blocked storage setting limits changes to the current session.

1. Open the HTTPS site. On Android, choose **Install** or use Chrome’s menu. On iPhone, choose **Share → Add to Home Screen** in Safari.
2. Launch the installed app online, open the download icon and wait for **Ready offline**. The saved copy includes the planner, timetable and diagram. Street tiles, forecasts and updates need a connection.
3. Choose **Update** to reload a new release, or close all app windows to activate it. The app checks at startup, on reconnect, on return to the foreground and hourly while visible.

If the saved week has expired, reconnect and check the displayed date range. Clearing site data removes offline content and favorites.
