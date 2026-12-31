# Weather Sight development

Maintain the weather_sight integration and /weather-sight panel. Keep the five views, native Home Assistant navigation, optional entity reassignment, existing station helpers and graceful recovery from missing readings. Use the active theme, accessible controls and responsive layouts. Use assets/branding/master.svg and tools/brand.py for the integration and sidebar silhouette. Preserve MIT licensing and third-party notices.

Keep credentials, addresses, station coordinates, personal configurations and temporary builds out of the repository. Use counts in diagnostics. Keep provider polling shared and bounded. Treat missing or stale readings as unknown. Document assumptions and avoid unmeasured accuracy claims.

Review existing code and run the validation steps in .github/workflows/release.yml. Test unit conversions, gaps, partial forecasts, score weighting, source reassignment, reload and phone layouts. Refresh synthetic screenshots after UI changes. Update docs, release notes, changelog, manifest, constants and frontend cache versions together. Build using tools/package.py and verify the ZIP and SHA-256. Use semantic versions. Push and publish only when authorised. Monitor Actions and confirm the release downloads before reporting success.
