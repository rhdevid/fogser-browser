fn main() {
    #[cfg(target_os = "windows")]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/icon.ico");
        res.set("ProductName", "Fogser Browser");
        res.set("FileDescription", "Fogser Browser — Fast, minimalist desktop browser");
        res.set("CompanyName", "Fogser");
        res.set("LegalCopyright", "Copyright (c) 2027 Fogser");
        res.set("ProductVersion", "1.0.0.0");
        res.set("FileVersion", "1.0.0.0");
        res.set("OriginalFilename", "fogser-browser.exe");
        res.compile().expect("failed to embed Windows icon and version resources");
    }
}
