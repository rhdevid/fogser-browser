use std::time::{SystemTime, UNIX_EPOCH};

pub fn is_internal_url(url: &str) -> bool {
    url.starts_with("fogser://")
}

pub fn is_search_url(url: &str) -> bool {
    url == "fogser://search" || url.starts_with("fogser://search?")
}

pub fn is_external_url(input: &str) -> bool {
    let lower = input.trim().to_ascii_lowercase();
    lower.starts_with("http://") || lower.starts_with("https://")
}

pub fn extract_search_query(url: &str) -> String {
    if let Some(pos) = url.find("?q=") {
        let raw = &url[pos + 3..];
        let end = raw.find('&').unwrap_or(raw.len());
        urlencoding::decode(&raw[..end])
            .map(|s| s.into_owned())
            .unwrap_or_else(|_| raw[..end].to_string())
    } else {
        String::new()
    }
}

pub fn domain_label(url: &str) -> String {
    if is_internal_url(url) {
        return url.to_string();
    }
    let stripped = url
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_start_matches("www.");
    stripped.split('/').next().unwrap_or(stripped).to_string()
}

pub fn title_for_url(url: &str) -> String {
    if is_search_url(url) {
        let q = extract_search_query(url);
        return if q.is_empty() {
            "Fogser Search".into()
        } else {
            format!("{q} - Fogser Search")
        };
    }
    match url {
        "fogser://newtab" => "New Tab".into(),
        "fogser://home" => "Home".into(),
        "fogser://downloads" => "Downloads".into(),
        "fogser://bookmarks" => "Bookmarks".into(),
        "fogser://history" => "History".into(),
        "fogser://extensions" => "Extensions".into(),
        "fogser://settings" => "Settings".into(),
        "fogser://help" => "Help".into(),
        other => domain_label(other),
    }
}

pub fn unique_id(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{prefix}-{nanos}")
}
