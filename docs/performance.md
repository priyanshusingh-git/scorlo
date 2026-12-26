# Performance

Student layouts load session and link information. Home, results, rankings and profile request only the data they display. The student snapshot remains cached on the server and in the database. PDF code loads when a student requests a download.

## Monitoring

In production, approximately 10% of document visits report Web Vitals to `/api/performance`. The endpoint writes structured `web_vital` records to platform logs. Records contain a metric ID, value, route group and device category. They omit query strings and account identifiers. Metrics may be reported more than once. Use the latest value for each metric ID when aggregating.

Set `NEXT_PUBLIC_PERFORMANCE_MONITORING=off` at build time to disable client reporting. Set `PERFORMANCE_MONITORING_ENABLED=false` to disable server logging at runtime.

Export logs to a metrics service for percentile charts and alerts. The app does not include a hosted analytics dashboard.

## Validation

Test a production deployment on mobile and desktop. Compare the 75th percentile of LCP (target ≤ 2.5 s), INP (≤ 200 ms) and CLS (≤ 0.1). Check cold and warm student pages and admin lists separately. Use browser Lighthouse for repeatable lab tests and real-user metrics for actual experience.

Check database timings before adding indexes or changing cache lifetimes. Cache rebuilds can still be expensive on a miss.
