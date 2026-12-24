//! Files the user picks. On desktop a pick is a path. On Android it is a `content://` address that neither
//! `std::fs` nor FFmpeg can open, so a picked file is copied into app storage, and a file to save is written
//! there first and then copied to the chosen place.

use std::path::PathBuf;

use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::{FileDialogBuilder, FilePath};

use crate::errors::AppResult;

/// A file-type filter. Android turns extensions into MIME types and would hide our own file types, so the
/// filter is only for desktop.
pub trait DesktopFilter {
    fn desktop_filter(self, name: impl Into<String>, extensions: &[&str]) -> Self;
}

impl<R: Runtime> DesktopFilter for FileDialogBuilder<R> {
    fn desktop_filter(self, name: impl Into<String>, extensions: &[&str]) -> Self {
        #[cfg(desktop)]
        return self.add_filter(name, extensions);
        #[cfg(mobile)]
        {
            let _ = (name.into(), extensions);
            self
        }
    }
}

/// Where to write a file the user is saving.
pub struct SaveTarget {
    pub path: PathBuf,
    #[cfg(mobile)]
    chosen: FilePath,
}

#[cfg(desktop)]
pub fn local_file(_app: &AppHandle, picked: FilePath) -> Option<PathBuf> {
    picked.into_path().ok()
}

#[cfg(desktop)]
pub fn save_target(_app: &AppHandle, picked: FilePath, _name: &str) -> Option<SaveTarget> {
    picked.into_path().ok().map(|path| SaveTarget { path })
}

#[cfg(desktop)]
impl SaveTarget {
    /// The file is already where the user asked for it. Returns what to show them.
    pub fn commit(&self, _app: &AppHandle) -> AppResult<String> {
        Ok(self.path.to_string_lossy().into_owned())
    }
}

#[cfg(mobile)]
pub use mobile::{local_file, save_target};

#[cfg(mobile)]
mod mobile {
    use std::fs::{self, File};
    use std::io;
    use std::path::Path;

    use tauri::Manager;
    use tauri_plugin_fs::{FsExt, OpenOptions};

    use super::*;
    use crate::commands::export::safe_file_stem;

    /// The name the picked document has for the user, made safe to use as a file name.
    fn display_name(app: &AppHandle, picked: &FilePath) -> String {
        let raw = app
            .path()
            .file_name(&picked.to_string())
            .unwrap_or_default();
        let raw = Path::new(&raw);
        let stem = safe_file_stem(&raw.file_stem().unwrap_or_default().to_string_lossy());
        match raw.extension() {
            Some(ext) => format!("{stem}.{}", ext.to_string_lossy().to_lowercase()),
            None => stem,
        }
    }

    fn same_content(a: &Path, b: &Path) -> io::Result<bool> {
        if fs::metadata(a)?.len() != fs::metadata(b)?.len() {
            return Ok(false);
        }
        let (mut a, mut b) = (
            io::BufReader::new(File::open(a)?),
            io::BufReader::new(File::open(b)?),
        );
        loop {
            use io::BufRead;
            let (x, y) = (a.fill_buf()?, b.fill_buf()?);
            let n = x.len().min(y.len());
            if n == 0 {
                return Ok(x.len() == y.len());
            }
            if x[..n] != y[..n] {
                return Ok(false);
            }
            a.consume(n);
            b.consume(n);
        }
    }

    /// Copy the picked document into app storage. Picking the same file again returns the same copy.
    fn copy_in(app: &AppHandle, picked: FilePath) -> io::Result<PathBuf> {
        let dir = app
            .path()
            .app_data_dir()
            .map_err(io::Error::other)?
            .join("imports");
        fs::create_dir_all(&dir)?;
        let name = display_name(app, &picked);
        let part = dir.join(".incoming");
        let mut read = OpenOptions::new();
        read.read(true);
        let mut source = app.fs().open(picked, read)?;
        io::copy(&mut source, &mut File::create(&part)?)?;
        let mut target = dir.join(&name);
        let mut n = 2;
        while target.exists() {
            if same_content(&part, &target)? {
                fs::remove_file(&part)?;
                return Ok(target);
            }
            target = dir.join(format!("{n} {name}"));
            n += 1;
        }
        fs::rename(&part, &target)?;
        Ok(target)
    }

    pub fn local_file(app: &AppHandle, picked: FilePath) -> Option<PathBuf> {
        copy_in(app, picked).ok()
    }

    pub fn save_target(app: &AppHandle, picked: FilePath, name: &str) -> Option<SaveTarget> {
        let dir = app.path().app_cache_dir().ok()?.join("saving");
        fs::create_dir_all(&dir).ok()?;
        Some(SaveTarget {
            path: dir.join(name),
            chosen: picked,
        })
    }

    impl SaveTarget {
        /// Copy the finished file to the place the user chose. Returns its name, to show them.
        pub fn commit(&self, app: &AppHandle) -> AppResult<String> {
            let mut write = OpenOptions::new();
            write.write(true).truncate(true);
            let mut out = app.fs().open(self.chosen.clone(), write)?;
            io::copy(&mut File::open(&self.path)?, &mut out)?;
            out.sync_all().ok();
            let name = display_name(app, &self.chosen);
            fs::remove_file(&self.path).ok();
            Ok(name)
        }
    }
}
