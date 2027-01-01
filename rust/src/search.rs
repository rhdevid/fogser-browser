use std::sync::mpsc::Sender;
use std::thread;
use std::time::{Duration, Instant};

use eframe::egui;

#[derive(serde::Deserialize, Clone, Debug)]
pub struct SearchResult {
    pub url: String,
    pub domain: String,
    pub title: String,
    pub description: String,
    pub boosted: bool,
}

#[derive(serde::Deserialize, Debug)]
pub struct SearchResponse {
    pub results: Vec<SearchResult>,
}

pub enum SearchMessage {
    Finished {
        query: String,
        results: Result<Vec<SearchResult>, String>,
        elapsed_ms: u128,
    },
}

/// Dispatches an asynchronous HTTP GET request on a background thread
/// so the egui UI never blocks while waiting for the Cloudflare Worker response.
pub fn spawn_search_request(
    query: String,
    encoded_query: String,
    tx: Sender<SearchMessage>,
    ctx: egui::Context,
) {
    let endpoint = format!("{}?q={}", crate::FOGSER_SEARCH_API_URL, encoded_query);

    thread::spawn(move || {
        let started = Instant::now();
        let result = (|| -> Result<Vec<SearchResult>, String> {
            let client = reqwest::blocking::Client::builder()
                .timeout(Duration::from_secs(12))
                .build()
                .map_err(|e| format!("HTTP client error: {e}"))?;

            let response = client
                .get(&endpoint)
                .header("Accept", "application/json")
                .send()
                .map_err(|e| format!("Request failed: {e}"))?;

            if !response.status().is_success() {
                return Err(format!("Server returned HTTP {}", response.status()));
            }

            let parsed: SearchResponse = response
                .json()
                .map_err(|e| format!("Failed to parse JSON response: {e}"))?;

            Ok(parsed.results)
        })();

        let elapsed_ms = started.elapsed().as_millis();
        let _ = tx.send(SearchMessage::Finished {
            query,
            results: result,
            elapsed_ms,
        });
        ctx.request_repaint();
    });
}
