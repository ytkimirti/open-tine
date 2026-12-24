// Plays a script from stdin through the C++ engine and writes raw stereo floats, for tests/plugin.test.ts.
// Lines: reed sr seconds block | then "t what a b": d key vel, u key, p value, k knob value, v offset gap | h hardness age, t tap, n noise knock
#include "../src/Engine.h"
#include <chrono>
#include <iostream>
#include <memory>
#include <string>
int main() {
    int reed, block; double sr, secs; std::cin >> reed >> sr >> secs >> block; auto e = std::make_unique<tine::Engine>(sr, reed != 0);
    struct Do { double t; char w; double a, b; }; std::vector<Do> list; Do d; while (std::cin >> d.t >> d.w >> d.a >> d.b) list.push_back(d);
    const int n = (int) (sr * secs); std::vector<float> L((size_t) n), R((size_t) n); size_t next = 0; const auto from = std::chrono::steady_clock::now();
    for (int x = 0; x < n; x += block) {
        for (; next < list.size() && list[next].t * sr <= x; next++) { const auto& q = list[next]; auto v = e->voice(); switch (q.w) {
            case 'd': e->down((int) q.a, q.b); break; case 'u': e->up((int) q.a); break; case 'p': e->setPedal(q.a); break; case 'k': e->setKnob((int) q.a, q.b); break;
            case 'v': v.offset = q.a; v.gap = q.b; e->setVoicing(v); break; case 'h': v.hardness = q.a; v.age = q.b; e->setVoicing(v); break; case 't': e->setTap((int) q.a); break; case 'n': e->noise = q.a; e->knock = q.b; break; default: return 2; } }
        e->render(L.data() + x, R.data() + x, std::min(block, n - x));
    }
    std::cerr << std::chrono::duration<double>(std::chrono::steady_clock::now() - from).count() / secs * 100 << "% of real time\n";
    std::fwrite(L.data(), 4, (size_t) n, stdout); std::fwrite(R.data(), 4, (size_t) n, stdout);
}
