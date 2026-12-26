extends Node
# Two phones in one process: finding, codes, versions, big things, going away and coming back.  godot --headless --path . res://dev/link.tscn
var n := 0; var bad := 0
func say(ok: bool, s: String) -> void:
	n += 1; bad += 0 if ok else 1; print("%s %s (%.1f s)" % ["ok    " if ok else "FAILED", s, Time.get_ticks_msec() / 1000.0])
func until(f: Callable, s: String, secs := 8.0) -> bool:
	var t := Time.get_ticks_msec() + secs * 1000.0
	while Time.get_ticks_msec() < t:
		if f.call(): say(true, s); return true
		await get_tree().process_frame
	say(false, s); return false
func phone(id: String, app := "0.1.1") -> Link: var l := Link.new(); l.me = {"id": id, "name": "Phone " + id, "app": app}; l.also = ["127.0.0.1"]; add_child(l); return l
func _ready() -> void:
	for ip in ["192.168.1.23", "10.0.255.1", "192.168.43.1", "172.20.10.4"]: say(Link.from_code(Link.code(ip), ip) == ip, "the code of %s is %s" % [ip, Link.code(ip)])
	var wrong := 0; var c := Link.code("192.168.1.23"); for i in 4: for x in Link.LETTERS: var d := c; d[i] = x; if x != c[i] and Link.from_code(d, "192.168.1.9"): wrong += 1
	say(wrong < 12, "a slip in a code is caught (%d of 124 get through)" % wrong)
	var a := phone("a"); var b := phone("b"); var ha := []; var hb := []; a.heard.connect(func(m): ha.append(m)); b.heard.connect(func(m): hb.append(m)); var gone := [0, 0]; a.lost.connect(func(): gone[0] += 1); b.lost.connect(func(): gone[1] += 1)
	say(a.host({"duel": ""}), "a room opens"); b.scan(); await until(func(): return b.rooms.has("a"), "the other phone finds it by itself"); b.join("127.0.0.1", b.rooms.a.port); await until(func(): return a.up and b.up and a.pal.id == "b" and b.pal.name == "Phone a", "and joins")
	var pic := PackedByteArray(); pic.resize(3000000); for i in 300000: pic[i * 10] = i % 251
	a.say({"t": "x", "n": 1}); b.say({"t": "pic", "b": pic}); a.say({"t": "x", "n": 2}); await until(func(): return ha.size() == 1 and ha[0].b == pic and hb.size() == 2 and hb[0].n == 1 and hb[1].n == 2, "three megabytes arrive whole, and words in order")
	var other := phone("c"); var no := []; other.refused.connect(func(w, _v): no.append(w)); other.join("127.0.0.1"); await until(func(): return no == ["full"], "a third phone is told that the room is full"); say(a.up and b.up, "and disturbs nobody")
	b._drop(); await until(func(): return a.up and b.up and gone[1] == 1, "a dropped connection comes back by itself")
	a.sock.disconnect_from_host(); await until(func(): return gone[0] >= 1 and a.up and b.up, "from the other side too", 12)
	await get_tree().create_timer(10.0).timeout; say(a.up and b.up and a.silent() < 3.0 and b.silent() < 3.0 and b.trip < 0.2, "ten quiet seconds change nothing"); b.set_process(false); await until(func(): return a.silent() > Link.QUIET, "a phone that sleeps is noticed", 12); say(a.up, "but not thrown out yet"); await until(func(): return not a.up, "later its line is closed", 25); b.set_process(true); await until(func(): return a.up and b.up, "it wakes up and is back", 30)
	a.stop(); await until(func(): return not b.up, "the host closes the room"); await until(func(): return hb.any(func(m): return m.t == "bye"), "and says so")
	a.host({}); a.only = "z"; no.clear(); b.refused.connect(func(w, _v): no.append(w)); b.join("127.0.0.1"); await until(func(): return no == ["full"], "a room kept for somebody else stays shut"); a.only = "b"; b.join("127.0.0.1"); await until(func(): return a.up and b.up, "and opens for the one it is kept for")
	b.stop(); await until(func(): return not a.up, "the guest leaves"); a.only = ""; b.me.app = "0.1.2"; no.clear(); b.join("127.0.0.1"); var said := []; b.refused.connect(func(w, v): said.append([w, v])); await until(func(): return no == ["version"] and said == [["version", "0.1.1"]], "another version is refused, and says which")
	no.clear(); a.stop(); b.join("127.0.0.1"); await until(func(): return no == ["silent"], "nobody there: it gives up and says so", 20); b.me.app = "0.1.1"
	# a host that answers late, and one that sends rubbish
	var srv := TCPServer.new(); srv.listen(Link.PORT); no.clear(); b.join("127.0.0.1"); await get_tree().create_timer(9.0).timeout; say(no.is_empty() and b.sock != null, "nine seconds without an answer is not too long"); var q := srv.take_connection(); q.put_data(Link._pack({"t": "welcome", "id": "a", "name": "Slow", "app": "0.1.1"})); await until(func(): return b.up and b.pal.name == "Slow", "a slow host still gets its guest"); q.put_data("rubbish and more rubbish".to_utf8_buffer()); await until(func(): return not b.up, "rubbish ends the line, not the game"); srv.stop(); b.stop()
	a.host({}); var ok := 0
	for i in 25: b.join("127.0.0.1", a.server.get_local_port()); var t := Time.get_ticks_msec() + 3000; while not (a.up and b.up) and Time.get_ticks_msec() < t: a.say({"t": "x"}); await get_tree().process_frame
	if a.up and b.up: ok += 1
	await until(func(): return a.up and b.up, "25 joins in a row while the host talks")
	print("%d checks, %d failed" % [n, bad]); get_tree().quit(1 if bad else 0)
