use tauri::{WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;
use url::Url;

fn app_web_url() -> Url {
    let raw = std::env::var("KB_WEB_URL").unwrap_or_else(|_| "http://localhost:3000".into());
    Url::parse(&raw).unwrap_or_else(|err| {
        panic!("KB_WEB_URL must be a valid URL ({raw}): {err}");
    })
}

fn hosts_equivalent(a: &str, b: &str) -> bool {
    if a.eq_ignore_ascii_case(b) {
        return true;
    }
    let loopback = |h: &str| h.eq_ignore_ascii_case("localhost") || h == "127.0.0.1";
    loopback(a) && loopback(b)
}

fn is_app_navigation(url: &Url, app: &Url) -> bool {
    match url.scheme() {
        "tauri" | "asset" | "about" | "data" | "blob" => return true,
        "http" | "https" => {}
        _ => return false,
    }

    match (url.host_str(), app.host_str()) {
        (Some(host), Some(app_host)) if hosts_equivalent(host, app_host) => {
            url.port_or_known_default() == app.port_or_known_default()
        }
        _ => false,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let web_url = app_web_url();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let handle = app.handle().clone();
            let app_origin = web_url.clone();

            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(web_url.clone()))
                .title("Knowledge Base")
                .inner_size(1280.0, 800.0)
                .resizable(true)
                .on_navigation(move |url| {
                    if is_app_navigation(&url, &app_origin) {
                        return true;
                    }
                    if url.scheme() == "http" || url.scheme() == "https" {
                        let _ = handle.opener().open_url(url.as_str(), None::<&str>);
                        return false;
                    }
                    false
                })
                .build()?;

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Knowledge Base desktop shell");
}
