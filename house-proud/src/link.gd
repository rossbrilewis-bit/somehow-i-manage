class_name Link extends Node
## The WiFi between two phones: one opens a room, the other finds it by itself or by a short code. Lost connections are taken up again without anybody doing anything.
## What is said goes over TCP, so it arrives whole and in order. The words are Godot values, packed without objects.
signal joined(who: Dictionary) ## the other phone is there: {id, name, app}
signal lost ## it is gone, for now
signal heard(m: Dictionary)
signal found ## the list of rooms has changed
signal refused(why: String, app: String) ## "version", "full" or "silent"
const PORT := 48020; const FIND := 48021; const HERE := "HPRD!"; const WHO := "HPRD?"; const MOST := 24000000
const LETTERS := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const PATIENCE := 12.0 ## a slow phone that is loading can take this long to answer
const QUIET := 7.0 ## seconds without a sign of life before the players are told
var me := {"id": "", "name": "", "app": ""}; var pal := {}; var rooms := {}; var info := {}; var hosting := false; var only := "" ## only: the one phone this room is kept for
var server: TCPServer; var finder: PacketPeerUDP; var asker: PacketPeerUDP; var shouter: PacketPeerUDP; var sock: StreamPeerTCP; var up := false; var also: Array = [] ## more addresses to look at, for tests
var _in := PackedByteArray(); var _out := PackedByteArray(); var _new: Array = []; var last := 0.0; var beat := 0.0; var call_ := 0.0; var since := 0.0; var aim := []; var keep := false; var greeted := false; var skew := 0.0; var trip := 1e9; var _lock: Variant = null

static func now() -> float: return Time.get_unix_time_from_system()
func _tick() -> float: return Time.get_ticks_msec() / 1000.0
func silent() -> float: return _tick() - last if up else 1e9
func theirs() -> float: return now() + skew ## the clock of the phone that keeps the room

# ---- opening and finding
func host(what: Dictionary) -> bool:
	stop(); _wifi(true); hosting = true; keep = true; info = what; server = TCPServer.new()
	if server.listen(int(OS.get_environment("HP_PORT")) if OS.get_environment("HP_PORT") else PORT) != OK and server.listen(0) != OK: server = null; return false
	finder = PacketPeerUDP.new(); finder.set_broadcast_enabled(true); if finder.bind(FIND) != OK: finder = null # shouting still works
	shouter = PacketPeerUDP.new(); shouter.set_broadcast_enabled(true); shouter.bind(0); call_ = 0.0; return true
func scan() -> void:
	if asker: return
	_wifi(true); rooms.clear(); asker = PacketPeerUDP.new(); asker.set_broadcast_enabled(true); asker.bind(0); call_ = 0.0
	if not finder: finder = PacketPeerUDP.new(); finder.set_broadcast_enabled(true); if finder.bind(FIND) != OK: finder = null
func unscan() -> void:
	if asker: asker.close(); asker = null
	if not hosting and finder: finder.close(); finder = null
func join(ip: String, port := PORT) -> void: # carries on trying until stop(), once it has been in
	_drop(false); aim = [ip, port]; hosting = false; _reach()
func _reach() -> void:
	sock = StreamPeerTCP.new(); _in.clear(); _out.clear(); up = false; greeted = false; since = _tick()
	if sock.connect_to_host(aim[0], aim[1]) != OK: sock = null
func stop() -> void:
	keep = false
	if up: say({"t": "bye"}); _push(); _bye.append([sock, _tick()]); sock = null # closed a little later: closing at once can throw away what was just said
	_drop(false); unscan(); if server: server.stop(); server = null
	for q in _new: q[0].disconnect_from_host()
	_new.clear(); if finder: finder.close(); finder = null
	if shouter: shouter.close(); shouter = null
	hosting = false; aim = []; only = ""; trip = 1e9; skew = 0.0; _wifi(false)
func _drop(tell := true) -> void:
	if sock: sock.disconnect_from_host(); sock = null
	_in.clear(); _out.clear(); var was := up; up = false; since = _tick(); if was and tell: lost.emit()

# ---- saying and hearing
func say(m: Dictionary) -> bool:
	if not sock or not up and m.t not in ["hello", "welcome"]: return false
	_out.append_array(_pack(m)); _push(); return true
static func _pack(m: Dictionary) -> PackedByteArray:
	var b := var_to_bytes(m).compress(FileAccess.COMPRESSION_FASTLZ); var h := PackedByteArray(); h.resize(8); h.encode_u32(0, b.size()); h.encode_u32(4, var_to_bytes(m).size()); h.append_array(b); return h
func _push() -> void:
	while sock and _out.size() > 0:
		var r := sock.put_partial_data(_out.slice(0, 65536))
		if r[0] != OK or r[1] == 0: return
		_out = _out.slice(r[1])
## The whole messages in what has come in. Anything that makes no sense ends the connection.
static func _split(b: PackedByteArray, l: Array) -> PackedByteArray:
	var at := 0
	while b.size() - at >= 8:
		var n := b.decode_u32(at); var full := b.decode_u32(at + 4)
		if n > MOST or full > MOST: l.append({"t": "junk"}); return PackedByteArray()
		if b.size() - at - 8 < n: break
		var v: Variant = bytes_to_var(b.slice(at + 8, at + 8 + n).decompress(full, FileAccess.COMPRESSION_FASTLZ)); at += 8 + n
		if v is Dictionary and v.get("t") is String: l.append(v)
		else: l.append({"t": "junk"}); return PackedByteArray()
	return b.slice(at)

func _process(_dt: float) -> void:
	var t := _tick()
	if server: _door(t)
	for q in _bye.duplicate():
		q[0].poll(); if t - q[1] > 3.0: q[0].disconnect_from_host(); _bye.erase(q)
	if finder or asker or shouter: _ears(t)
	if not sock:
		if aim and keep and t - since > 2.0: _reach()
		return
	sock.poll(); var s := sock.get_status()
	if s == StreamPeerTCP.STATUS_CONNECTING:
		if t - since > PATIENCE: _fail()
		return
	if s != StreamPeerTCP.STATUS_CONNECTED: _fail(); return
	if not greeted and not hosting: greeted = true; since = t; sock.set_no_delay(true); say({"t": "hello", "id": me.id, "name": me.name, "app": me.app})
	var l := _read(sock, _in); _in = l.pop_front()
	for m in l: if not _take(m): return
	_push()
	if not up:
		if not hosting and t - since > PATIENCE * 2.0: _fail()
	elif t - beat > 1.5: beat = t; say({"t": "ping", "at": now()})
	if up and t - last > PATIENCE * 2.0: _fail() # asleep or out of reach
static func _read(q: StreamPeerTCP, old: PackedByteArray) -> Array:
	var n := q.get_available_bytes()
	if n > 0: var r := q.get_partial_data(n); if r[0] == OK: old.append_array(r[1])
	var l := []; var rest := _split(old, l); l.push_front(rest); return l
func _fail() -> void:
	var was := up; var had := keep; _drop()
	if not was and not had and not hosting: aim = []; refused.emit("silent", "")
func _take(m: Dictionary) -> bool: # false: this connection is over
	last = _tick()
	match m.t:
		"junk": _drop(); return false
		"ping": say({"t": "pong", "at": m.get("at", 0.0), "here": now()})
		"pong":
			var r: float = now() - float(m.get("at", 0.0)); if r >= 0.0 and r < trip * 1.02 + 0.002 and not hosting: trip = r; skew = float(m.get("here", 0.0)) + r * 0.5 - now()
		"bye": keep = false if not hosting else keep; _drop(); heard.emit(m); return false
		"no": keep = false; aim = []; _drop(false); refused.emit(str(m.get("why", "")), str(m.get("app", ""))); return false
		"welcome": up = true; keep = true; unscan(); pal = {"id": str(m.get("id", "")), "name": str(m.get("name", "")).left(20), "app": str(m.get("app", ""))}; trip = 1e9; beat = 0.0; joined.emit(pal)
		_: if up: heard.emit(m)
	return sock != null
func _door(t: float) -> void: # those who knock; only one gets in, but that one may come back at any time
	while server.is_connection_available(): var c := server.take_connection(); c.set_no_delay(true); _new.append([c, PackedByteArray(), t])
	for q in _new.duplicate():
		var c: StreamPeerTCP = q[0]; c.poll(); if c.get_status() != StreamPeerTCP.STATUS_CONNECTED or t - q[2] > PATIENCE * 3.0: c.disconnect_from_host(); _new.erase(q); continue
		var l := _read(c, q[1]); q[1] = l.pop_front(); if l.is_empty(): continue
		_new.erase(q); var m: Dictionary = l[0]; var id := str(m.get("id", "")); var why := "" 
		if m.t != "hello" or id == "": c.disconnect_from_host(); continue
		if str(m.get("app", "")) != me.app: why = "version"
		elif only and id != only or up and id != pal.id: why = "full"
		if why: c.put_data(_pack({"t": "no", "why": why, "app": me.app})); _bye.append([c, t]); if why == "version": refused.emit(why, str(m.get("app", "")))
		if why: continue
		_drop(up); sock = c; _in = q[1]; up = true; last = t; beat = 0.0; pal = {"id": id, "name": str(m.get("name", "")).left(20), "app": str(m.app)}; say({"t": "welcome", "id": me.id, "name": me.name, "app": me.app}); joined.emit(pal)
var _bye := []
func _ears(t: float) -> void:
	if t > call_:
		call_ = t + 1.2
		if hosting and not up: _shout(shouter, _here())
		if asker: _shout(asker, WHO)
	for u in [finder, asker]:
		while u and u.get_available_packet_count() > 0:
			var s: String = u.get_packet().get_string_from_utf8(); var ip: String = u.get_packet_ip()
			if s.begins_with(WHO) and hosting and u == finder: u.set_dest_address(ip, u.get_packet_port()); u.put_packet(_here().to_utf8_buffer())
			elif s.begins_with(HERE) and asker:
				var j := JSON.new(); if j.parse(s.substr(HERE.length())) != OK or not j.data is Dictionary or str(j.data.get("id", "")) in ["", me.id]: continue
				var had := rooms.has(j.data.id); rooms[j.data.id] = {"ip": ip, "port": int(j.data.get("port", PORT)), "name": str(j.data.get("name", "")).left(20), "app": str(j.data.get("app", "")), "duel": str(j.data.get("duel", "")), "seen": t}; if not had: found.emit()
	for k in rooms.keys(): if t - rooms[k].seen > 6.0: rooms.erase(k); found.emit()
func _here() -> String: var d := {"id": me.id, "name": me.name, "app": me.app, "port": server.get_local_port()}; d.merge(info); return HERE + JSON.stringify(d)
func _shout(u: PacketPeerUDP, s: String) -> void:
	if not u: return
	var l := ["255.255.255.255"] + also; for ip in addresses(): l.append(ip.get_basename() + ".255")
	for ip in l: if u.set_dest_address(ip, FIND) == OK: u.put_packet(s.to_utf8_buffer())

# ---- addresses and the short code
static func addresses() -> PackedStringArray: # this phone's own on the WiFi, the likeliest first
	var o := PackedStringArray()
	for i in IP.get_local_interfaces():
		var n := str(i.name); if ["lo", "rmnet", "ccmni", "tun", "ppp", "dummy", "docker", "veth"].any(func(k): return n.begins_with(k)): continue
		for a: String in i.addresses:
			if a.count(".") != 3 or a.begins_with("127.") or a.begins_with("169.254."): continue
			if ["wlan", "ap", "swlan"].any(func(k): return n.begins_with(k)): o.insert(0, a)
			else: o.append(a)
	return o
static func code(ip := "") -> String: # four letters: the last two numbers of the address, and four bits to catch a slip
	if ip == "": var l := addresses(); if l.is_empty(): return "" # inner
	else: ip = l[0]
	var p := ip.split("."); var v := int(p[2]) * 256 + int(p[3]); v = v * 16 + (v * 7 + v / 251 + 5) % 16; var o := ""; for i in 4: o = LETTERS[v % 32] + o; v /= 32
	return o
static func from_code(c: String, mine := "") -> String: # the address, or "" when it cannot be right
	c = c.strip_edges().to_upper().replace("0", "O").replace("O", "Q").replace("I", "J").replace("1", "J"); if c.length() != 4: return ""
	var v := 0; for x in c: var k := LETTERS.find(x); if k < 0: return ""
	else: v = v * 32 + k
	var w := v / 16; if (w * 7 + w / 251 + 5) % 16 != v % 16: return ""
	if mine == "": var l := addresses(); if l.is_empty(): return "" # inner
	else: mine = l[0]
	var p := mine.split("."); return "%s.%s.%d.%d" % [p[0], p[1], w / 256, w % 256]

## Android throws other phones' calls away unless asked not to, and would send ours over mobile data when the WiFi has no internet.
func _wifi(on: bool) -> void:
	if OS.get_name() != "Android" or not Engine.has_singleton("AndroidRuntime"): return
	var ctx = Engine.get_singleton("AndroidRuntime").getApplicationContext()
	if on and not _lock:
		var wm = ctx.getSystemService("wifi"); if wm: _lock = wm.createMulticastLock("houseproud"); if _lock: _lock.setReferenceCounted(false); _lock.acquire()
	elif not on and _lock: _lock.release(); _lock = null
	var cm = ctx.getSystemService("connectivity"); if not cm: return
	if on:
		for n in cm.getAllNetworks():
			var c = cm.getNetworkCapabilities(n); if c and c.hasTransport(1): cm.bindProcessToNetwork(n); break
	else: cm.bindProcessToNetwork(null)
	var e = JavaClassWrapper.get_exception(); if e: print("WiFi: ", e)
