class_name Places
## Where a house can stand. Real places in New Zealand, from the national survey's heights and photographs (LINZ, CC BY 4.0). Each needs assets/land/<key>* and a picture assets/ui/place_<key>.jpg.
## name, where, words, what the front of the house looks at, can it snow there
const ALL := {
	"queenstown": ["Fernhill", "Queenstown", "High above Lake Wakatipu, with the mountains across the water.", "the lake", true],
	"takapuna": ["Takapuna Beach", "Auckland", "On the sand, with Rangitoto straight ahead.", "the sea", false],
	"auckland": ["Northcote Point", "Auckland", "Across the harbour from the city and the Sky Tower.", "the city", false],
	"maunganui": ["Mount Maunganui", "Bay of Plenty", "Behind the dunes of the long surf beach, under the Mount.", "the beach", false],
	"tukituki": ["Tukituki River", "Hawke's Bay", "Above the braided river, facing Te Mata Peak.", "the river", false],
	"taupo": ["Lake Taupō", "Waikato", "On the shore, with Ruapehu far across the lake.", "the lake", true],
	"russell": ["Russell", "Bay of Islands", "On a green clifftop above a sheltered bay.", "the bay", false],
	"piha": ["Piha", "West Auckland", "Black sand, big surf and Lion Rock.", "the surf", false],
	"aoraki": ["Aoraki / Mount Cook", "Canterbury", "Alone in a wide valley that ends in the highest mountains.", "the mountains", true]}
const SKIES := {"": ["Clear", "sun"], "cloud": ["Cloudy", "cloud"], "mist": ["Mist", "cloud-fog"], "rain": ["Rain", "cloud-rain"], "snow": ["Snow", "snowflake"]}
static func about(k: String) -> Array: return ALL.get(k, ALL.queenstown)
static func name(k: String) -> String: var a := about(k); return "%s, %s" % [a[0], a[1]]
static func skies(k: String) -> Array: return SKIES.keys().filter(func(q): return q != "snow" or about(k)[4])
