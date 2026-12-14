use std::collections::HashMap;
use std::sync::LazyLock;

use laravel::Enum;
use laravel::context;
use laravel::view::minijinja::{self, value::Kwargs};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// A language the interface speaks. Spanish is the default for anyone the app can't place.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Enum)]
#[serde(rename_all = "lowercase")]
pub enum Locale {
    #[default]
    Es,
    En,
}

impl Locale {
    pub fn code(self) -> &'static str {
        match self {
            Self::Es => "es",
            Self::En => "en",
        }
    }

    pub fn parse(code: &str) -> Option<Self> {
        let language = code.split(['-', '_']).next().unwrap_or_default();

        match language.trim().to_ascii_lowercase().as_str() {
            "es" => Some(Self::Es),
            "en" => Some(Self::En),
            _ => None,
        }
    }

    /// The most preferred language of an `Accept-Language` header that the app speaks.
    pub fn from_accept_language(header: &str) -> Option<Self> {
        let mut ranges: Vec<(&str, f32)> = header
            .split(',')
            .map(|range| {
                let mut parts = range.split(';');
                let tag = parts.next().unwrap_or_default().trim();
                let quality = parts
                    .find_map(|part| part.trim().strip_prefix("q="))
                    .and_then(|q| q.parse().ok())
                    .unwrap_or(1.0);
                (tag, quality)
            })
            .filter(|(_, quality)| *quality > 0.0)
            .collect();
        ranges.sort_by(|a, b| b.1.total_cmp(&a.1));

        ranges.into_iter().find_map(|(tag, _)| Self::parse(tag))
    }

    /// The language of the request or job that is running.
    pub fn current() -> Self {
        context::get_hidden::<Self>(CONTEXT_KEY).unwrap_or_default()
    }

    /// Makes this the language of the rest of the request or job.
    pub fn activate(self) {
        context::add_hidden(CONTEXT_KEY, self);
    }
}

const CONTEXT_KEY: &str = "locale";

impl Locale {
    /// The text of `key` in this language, with each `:name` placeholder filled in from `params`.
    /// A missing key comes back as itself, so a gap shows up on the page instead of failing.
    pub fn translate(self, key: &str, params: &[(&str, &str)]) -> String {
        let Some(text) = self.lookup(key) else {
            return key.to_owned();
        };

        params.iter().fold(text.to_owned(), |text, (name, value)| {
            text.replace(&format!(":{name}"), value)
        })
    }

    pub fn has(self, key: &str) -> bool {
        self.lookup(key).is_some()
    }

    fn lookup(self, key: &str) -> Option<&'static str> {
        let (namespace, path) = key.split_once('.')?;
        let catalogue = CATALOGUES.get(&self)?.get(namespace)?;

        path.split('.')
            .try_fold(catalogue, |node, part| node.get(part))?
            .as_str()
    }
}

/// The text of `key` in the current language.
pub fn t(key: &str) -> String {
    Locale::current().translate(key, &[])
}

/// The text of `key` in the current language, with its `:name` placeholders filled in.
pub fn t_with(key: &str, params: &[(&str, &str)]) -> String {
    Locale::current().translate(key, params)
}

/// `t(key, locale, name=value, …)` for templates. Emails render away from the request that sent
/// them, so they name their language instead of reading the current one.
pub fn template_function(key: &str, locale: &str, params: Kwargs) -> Result<String, minijinja::Error> {
    let values = params
        .args()
        .map(|name| Ok((name, params.get::<String>(name)?)))
        .collect::<Result<Vec<_>, minijinja::Error>>()?;
    let params: Vec<(&str, &str)> = values.iter().map(|(name, value)| (*name, value.as_str())).collect();

    Ok(Locale::parse(locale).unwrap_or_default().translate(key, &params))
}

/// The server's own texts. The frontend loads every file under `lang/` itself; these are the ones Rust needs.
macro_rules! catalogues {
    ($($namespace:literal),* $(,)?) => {
        [$(
            ((Locale::Es, $namespace), include_str!(concat!("../lang/es/", $namespace, ".json"))),
            ((Locale::En, $namespace), include_str!(concat!("../lang/en/", $namespace, ".json"))),
        )*]
    };
}

static CATALOGUES: LazyLock<HashMap<Locale, HashMap<&'static str, Value>>> = LazyLock::new(|| {
    let mut catalogues: HashMap<Locale, HashMap<&'static str, Value>> = HashMap::new();
    for ((locale, namespace), json) in catalogues!["validation", "status", "errors", "access", "titles", "mail"] {
        let catalogue = serde_json::from_str(json).expect("lang files are valid JSON");
        catalogues.entry(locale).or_default().insert(namespace, catalogue);
    }

    catalogues
});
