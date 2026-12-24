//! Startup on Android.

use tauri::{AppHandle, Manager};

use crate::media::text::load_bundled_fonts;
use crate::media::tools;

include!(concat!(env!("OUT_DIR"), "/android_fonts.rs"));

/// The temp folder, the bundled fonts and FFmpeg are all somewhere else on a phone.
pub fn prepare(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    // Android has no writable /tmp. Nothing else is running yet when this is set.
    let cache = app.path().app_cache_dir()?;
    let tmp = cache.join("tmp");
    std::fs::create_dir_all(&tmp)?;
    unsafe { std::env::set_var("TMPDIR", &tmp) };

    // Files inside an APK have no path, so the fonts are compiled in and written out once per version.
    let fonts = app
        .path()
        .app_data_dir()?
        .join(format!("bundled-fonts-{}", env!("CARGO_PKG_VERSION")));
    std::fs::create_dir_all(&fonts)?;
    for (name, bytes) in ANDROID_FONTS {
        let file = fonts.join(name);
        if std::fs::metadata(&file).map_or(true, |m| m.len() != bytes.len() as u64) {
            std::fs::write(file, bytes)?;
        }
    }
    load_bundled_fonts(&fonts);

    if let Some(dir) = tools::native_library_dir() {
        tools::set_bundled_dir(dir);
    }
    Ok(())
}
