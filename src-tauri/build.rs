fn main() {
    link_macos_compiler_runtime();
    embed_android_fonts();
    tauri_build::build()
}

/// whisper.cpp's Metal code asks "is this macOS new enough?" at run time (`@available`). When the app targets
/// an older macOS than the build machine, that check needs a helper from clang's runtime library, which Rust
/// does not link by default. Ask clang where the library is and link it.
fn link_macos_compiler_runtime() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("macos") {
        return;
    }
    let Ok(output) = std::process::Command::new("clang")
        .arg("--print-runtime-dir")
        .output()
    else {
        return;
    };
    let dir = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if output.status.success()
        && std::path::Path::new(&dir)
            .join("libclang_rt.osx.a")
            .is_file()
    {
        println!("cargo:rustc-link-search=native={dir}");
        println!("cargo:rustc-link-lib=static=clang_rt.osx");
    }
}

/// Android cannot read a folder inside the APK, so the bundled fonts are compiled into the app.
fn embed_android_fonts() {
    println!("cargo:rerun-if-changed=assets/fonts");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("android") {
        return;
    }
    let root = std::env::var("CARGO_MANIFEST_DIR").expect("set by cargo");
    let mut names: Vec<String> = std::fs::read_dir(format!("{root}/assets/fonts"))
        .expect("the fonts folder")
        .filter_map(|e| e.ok()?.file_name().into_string().ok())
        .filter(|n| n.ends_with(".ttf"))
        .collect();
    names.sort();
    let entries: String = names
        .iter()
        .map(|n| format!("    ({n:?}, include_bytes!(\"{root}/assets/fonts/{n}\")),\n"))
        .collect();
    let out = std::env::var("OUT_DIR").expect("set by cargo");
    std::fs::write(
        format!("{out}/android_fonts.rs"),
        format!("static ANDROID_FONTS: &[(&str, &[u8])] = &[\n{entries}];\n"),
    )
    .expect("write the font list");
}
