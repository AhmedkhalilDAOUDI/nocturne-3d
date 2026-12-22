// Nocturne. Original instrumental cues. Run tools/score.sh on macOS.
// Concert pitches, one character after each pitch per additional eighth.
// '.' is an eighth rest. A lower-case p or s in front switches soloist.
#include <AudioToolbox/AudioToolbox.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <map>
#include <random>
#include <sstream>
#include <stdexcept>
#include <string>
#include <vector>
using namespace std;

struct Bar { const char *chord, *line; };
struct Piece { string name; int bpm, meter; vector<Bar> bars; };
const Piece velvet{"velvet",68,4,{
    {"Bbm9",  "s . F4- Ab4 C5-- Bb4"},
    {"Eb13",  "G4--- . F4 G4 Ab4"},
    {"AbM9",  "C5-- Bb4 G4-- Eb4"},
    {"DbM9",  "F4---- . p Ab4 C5"},
    {"Cm7b5", "s . Eb4 Gb4 Bb4- Ab4 Gb4 Eb4"},
    {"F7b9",  "A3-- C4 Eb4 Gb4- F4"},
    {"Bbm9",  "Db4----- . ."},
    {"F7alt", "p . A4 C5 Eb5 Ab5- Gb5 Eb5"},

    {"Bbm9",  "s . F4- Ab4 C5-- Db5"},
    {"Eb13",  "Bb4--- . Ab4 G4 F4"},
    {"AbM9",  "Eb4- G4 Bb4 C5- Eb5-"},
    {"DbM9",  "C5--- Ab4-- ."},
    {"Cm7b5", "s . Bb4- Gb4 Eb4-- Db4"},
    {"F7b9",  "C4 A3- C4 Eb4 F4 Gb4 A4"},
    {"Bbm9",  "Bb4---- . p Db5 F5"},
    {"Bb13",  "Ab5-- G5 F5 D5- Bb4"},

    {"Ebm9",  "s Gb4-- Bb4 F5-- Eb5"},
    {"Ab13",  "C5- Ab4- F4-- ."},
    {"DbM9",  "p . Ab4 Db5 Eb5 F5-- C5"},
    {"DbM9",  "Ab4--- . F4 Ab4 C5"},
    {"Dm7b5", "s . D4 F4 Ab4 C5-- Ab4"},
    {"G7b9",  "B4--- . D5 C5 B4"},
    {"Cm7b5", "Bb4-- Gb4 Eb4- C4-"},
    {"F7alt", "Eb4---- p Gb5 Eb5 C5"},

    {"Bbm9",  "s F4-- Ab4 C5-- Bb4"},
    {"Eb13",  "G4--- p Bb4 C5 F5 G5"},
    {"AbM9",  "s . G4 Eb4 G4 Bb4- C5-"},
    {"DbM9",  "F4---- . Ab4 C5"},
    {"Cm7b5", "Bb4-- Gb4 Eb4-- C4"},
    {"F7b9",  "A3- C4 Eb4 Gb4-- F4"},
    {"Bbm6",  "Bb3------ ."},
    {"F7alt", "p . C5 Ab4 A4 Eb5-- Gb4"}
}};

const Piece blue{"blue",60,3,{
    {"EbM9", "p G4- Bb4 F5--"},
    {"Gm9",  "D5--- Bb4 G4"},
    {"Fm9",  "Ab4-- C5 Eb5-"},
    {"Bb13", "D5-- C5 Bb4-"},
    {"EbM9", "G4-- F4 Eb4 G4"},
    {"Cm9",  "Bb4--- D5-"},
    {"Fm9",  "C5- G4 Ab4 C5 Eb5"},
    {"Bb7b9","B4--- . ."},
    {"EbM9", "s . G4 Bb4 F5--"},
    {"Gm9",  "D5--- Bb4-"},
    {"Fm9",  "C5- Ab4 G4 F4-"},
    {"Bb13", "D4--- . F4"},
    {"Gm9",  "G4-- Bb4 D5-"},
    {"C7b9", "Db5- Bb4 G4 E4-"},
    {"Fm9",  "F4---- ."},
    {"Bb13", "p D5- F5 G5 Bb5-"},
    {"AbM9", "C6--- G5 Eb5"},
    {"Abm6", "F5- Eb5 B4 Ab4-"},
    {"EbM9", "G4- Bb4 Eb5 F5 G5"},
    {"Cm9",  "D5--- . ."},
    {"Am7b5","s . A3 C4 Eb4 G4-"},
    {"D7b9", "F#4-- A4 C5-"},
    {"Gm9",  "Bb4--- . F4"},
    {"C7alt","E4---- ."},
    {"Fm9",  "p Ab4- C5 G5--"},
    {"Bb13", "F5-- D5 Bb4-"},
    {"Gm9",  "s . D4 G4 Bb4 D5-"},
    {"C7b9", "Db5-- C5 Bb4-"},
    {"Fm9",  "Ab4- G4 F4 C4-"},
    {"Bb13", "D4--- F4-"},
    {"EbM9", "Eb4---- ."},
    {"Bb13", "p . D5 Bb4 G4 F4 D4"}
}};

const Piece last{"last",84,4,{
    {"FM9",  "s . A4 C5 D5- C5 A4 F4"},
    {"Dm9",  "E4-- F4 A4-- C5"},
    {"Gm9",  "Bb4- D5- A4- G4 F4"},
    {"C13",  "E4--- . G4 Bb4 C5"},
    {"Am9",  "E5-- C5 B4-- A4"},
    {"D7b9", "F#4- A4 C5 Eb5-- D5"},
    {"Gm9",  "Bb4----- . ."},
    {"C13",  "p . E5 D5 Bb4 G4- E4 G4"},
    {"FM9",  "s . A4 C5 D5- C5 A4 F4"},
    {"Dm9",  "E4-- F4 A4-- G4"},
    {"Gm9",  "Bb4- A4 G4 F4- D4-"},
    {"C13",  "G4--- . F4 E4 G4"},
    {"FM9",  "A4- C5 D5 E5-- C5"},
    {"F13",  "Eb5-- D5 C5-- A4"},
    {"BbM9", "Bb4--- p D5 F5 A5 Bb5"},
    {"BbM9", "C6-- A5 F5 D5 C5 Bb4"},
    {"Bm7b5","D5- F5 A5 B5- A5 F5"},
    {"E7b9", "G#5-- E5 F5- D5 B4"},
    {"Am9",  "C5-- E5 B5-- G5"},
    {"D13",  "F#5- E5 C5 A4-- ."},
    {"Gm9",  "s . D4 F4 G4 Bb4- D5-"},
    {"Db9",  "Eb5- Db5 B4 Ab4-- F4"},
    {"C13",  "G4-- E4 Bb4-- G4"},
    {"C7alt","Eb4-- E4 . G4 Ab4 Bb4"},
    {"FM9",  "s C5-- A4 D5- C5 A4"},
    {"Dm9",  "E5--- p A5 G5 E5 D5"},
    {"Gm9",  "s . D4 G4 A4 Bb4- D5-"},
    {"C13",  "E5-- D5 Bb4- G4-"},
    {"Am9",  "A4- B4 C5 E5-- C5"},
    {"D7b9", "Eb5- C5 A4 F#4- A4 C5"},
    {"Gm9",  "D5-- Bb4 G4- F4 D4"},
    {"C13",  "E4--- p Bb4 D5 G5 E5"}
}};

// The notes the player found are the complete opening bar. Start on
// unaccompanied piano, then have the tenor answer from the other side.
const Piece june{"june",76,4,{
    {"Dm9",  "p D4- F4 A4 G4- E4-"},
    {"Gm9",  "D4--- . F4 A4 Bb4"},
    {"C13",  "A4-- G4 E4-- D4"},
    {"FM9",  "C4---- . C5 A4"},
    {"BbM9", "s . F4- A4 D5-- C5"},
    {"Em7b5","Bb4--- . A4 G4 F4"},
    {"A7b9", "E4- C#4 E4 Bb4- A4 G4"},
    {"Dm9",  "F4---- . . ."},
    {"Dm9",  "s D4- F4 A4 G4- E4-"},
    {"Gm9",  "F4--- . D4 F4 A4"},
    {"C13",  "Bb4- C5 Bb4 A4- G4-"},
    {"FM9",  "A4---- p C5 A4 F4"},
    {"BbM9", "D4-- F4 A4-- C5"},
    {"Em7b5","Bb4--- A4 G4 F4 E4"},
    {"A7b9", "C#4-- D4 E4- G4-"},
    {"Dm9",  "F4------ ."},
    {"GM9",  "s B4-- D5 F#5-- D5"},
    {"Gm9",  "Bb4---- A4 G4 F4"},
    {"C13",  "E4- G4 A4 D5- C5 Bb4"},
    {"FM9",  "A4---- . . ."},
    {"Am9",  "p C5- E5 G5 B5-- A5"},
    {"D7b9", "F#5--- Eb5- D5 C5"},
    {"Gm9",  "Bb4-- A4 G4- F4-"},
    {"A7alt","E4----- . ."},
    {"Dm9",  "s D4- F4 A4 G4- E4-"},
    {"Gm9",  "D4--- . F4 A4 Bb4"},
    {"C13",  "C5-- Bb4 A4- E4 G4"},
    {"FM9",  "F4--- p F5 E5 D5 C5"},
    {"BbM9", "s D5-- C5 A4- F4-"},
    {"Em7b5","E4- F4 G4 Bb4- A4 G4"},
    {"A7b9", "C#4--- . E4 G4 Bb4"},
    {"Dm6",  "A4--- . . . ."}
}};

constexpr int sr=44100;
constexpr double tau=6.283185307179586;
int pitch(const string &token, size_t &i) {
    int n=map<char,int>{{'C',0},{'D',2},{'E',4},{'F',5},{'G',7},{'A',9},{'B',11}}.at(token.at(i++));
    if(token[i]=='b'){n--;i++;}
    if(token[i]=='#'){n++;i++;}
    return n;
}

struct Chord {
    int root;
    array<int,4> keys;
    Chord(string name){
        static const map<string,array<int,4>> shapes{
           {"m9",{3,7,10,14}},{"M9",{4,7,11,14}},{"13",{4,10,14,21}},
           {"9",{4,7,10,14}},{"m6",{3,7,9,14}},{"m7b5",{3,6,10,12}},
           {"7b9",{4,7,10,13}},{"7alt",{4,8,10,15}}};
        size_t i=0;
        root=pitch(name,i)+36;
        if(root>41)root-=12;
        keys=shapes.at(name.substr(i));
        for(int &key:keys) key=49+(key+root-25)%12;
        sort(keys.begin(),keys.end());
        // Lift the lower of close neighbors into the top voice.
        if(keys[1]-keys[0]<=2||keys.back()<58) {
            keys.front()+=12;
            sort(keys.begin(),keys.end());
        }
    }
};

mt19937 rng(8675309);
double randpm(){return double(rng())/rng.max()*2.-1.;}
struct Midi {
    int sample, op, a, b;
    bool operator<(const Midi &rhs)const{return sample<rhs.sample;}
};
struct Part {
    int program;
    vector<Midi> events;
    void midi(double time,int op,int a,int b) {
        events.push_back({int(round(time*sr)),op,a,b});
    }
    void note(double t,int n,double dur,double v){
        midi(t,0x90,n,clamp(int(round(v)),1,127));
        midi(t+dur,0x80,n,0);
    }
    void tenor(double t,int n,double dur,double v,bool start,bool end){
        // Sigh into long phrases; add a little air and a late, shallow vibrato.
        double scoop=(start ? .51:.093)+.04*randpm(), rate=5+.4*randpm();
        for(double a=0;a<dur;a+=.012){
            double tail=max(0.,1-(dur-a)/min(.29,dur*.35));
            double cents=-scoop*exp(-22*a)+.091*sin(rate*tau*a)*clamp(3.3*(a-.21),0.,1.)
                          -(end?.33:.028)*tail*tail+.008*sin(8*a);
            int wheel=8192+int(4096*cents);
            midi(t+a,0xe0,wheel%128,wheel>>7);
            double pressure=103-(start?36:16)*exp(-14*a)+15*sin(a/dur*3.14)-(end?57:10)*tail;
            midi(t+a,0xb0,11,int(pressure));
        }
        note(t,n,dur,v);
    }
};
struct Band {
    Part sax{66,{}}, piano{0,{}}, bass{32,{}};
    double beat; int length;
    explicit Band(const Piece& song) {
        const bool waltz=song.meter==3, walking=song.name=="last";
        beat=60./song.bpm;
        length=round(sr*beat*song.bars.size()*song.meter);
        int solo='p';
        for(size_t k=0;k<song.bars.size();k++){
            const auto &bar=song.bars[k];
            double down=k*song.meter*beat;
            auto offset=[&](int step){return (step/2+(step%2)*(waltz?.548:.605))*beat;};
            int step=0;
            string line=bar.line;
            bool start=true;
            for(size_t i=0;i<line.size();){
                if(line[i]==' '){i++;continue;}
                if(line[i]=='s'||line[i]=='p'){solo=line[i++];start=true;continue;}
                if(line[i]=='.'){step++;i++;start=true;continue;}
                int n=pitch(line,i); n+=12*(line.at(i++)-'0'+1);
                int from=step++;
                while(line[i]=='-'){step++;i++;}
                auto next=line.find_first_not_of(' ',i);
                bool end=next==string::npos||string(".ps").find(line[next])!=string::npos;
                double hold=offset(step)-offset(from);
                double t=down+offset(from)+.021+.009*randpm();
                if(solo=='s'){
                    sax.tenor(t,n,hold-(end?min(.115,hold*.22):.025),
                              72+randpm()*5+(start?5:0)-(end?5:0)+(hold>beat?4:0),start,end);
                }else{
                    piano.note(t,n,hold+(end?.11:.044),71+randpm()*5+(start?6:0));
                }
                start=false;
            }
            if(step!=song.meter*2) throw runtime_error(song.name+" bar "+to_string(k+1)+" has "+to_string(step)+" eighths");
            if(song.name=="june" && k==0)continue;
            Chord chord(bar.chord), next(song.bars[(k+1)%song.bars.size()].chord);
            int root=chord.root, fifth=root+(root>34?-5:7);
            if(string(bar.chord).find("m7b5")!=string::npos)fifth--;
            auto pluck=[&](int b,int pitch,double beats,double velocity){
                bass.note(down+b*beat+.008*randpm(),pitch,beat*beats,velocity+4*randpm());
            };
            pluck(0,root,walking?.91:1.74,82);
            if(walking)pluck(1,root+((string(bar.chord).find('m')!=string::npos)?3:4),.88,70);
            int approach=next.root+(root>next.root?1:-1);
            if(waltz){
                if(k%2)pluck(2,approach,.8,66);
                else pluck(2,fifth,.72,65);
            }else{
                bool pass=walking||k%4==3||k%4==1;
                pluck(2,fifth,pass?.87:1.51,75);
                if(pass)pluck(3,approach,.81,68);
            }
            auto comp=[&](int at,double beats,int velocity,bool shell=false){
                double t=down+offset(at)+randpm()*.012;
                for(int i=0;i<4;i++){
                    if(shell&&i==1)continue;
                    bool conflict=false;
                    for(auto &e:piano.events){
                        if(e.a==chord.keys[i] && e.op==0x90 && e.sample>sr*(t-.72) && e.sample<sr*(t+beat*beats))conflict=true;
                    }
                    if(!conflict)piano.note(t+i*.012+randpm()*.005,chord.keys[i],beat*beats-.017*i,velocity+i*2+randpm()*4);
                }
            };
            if(waltz){
                comp(k%4==3?0:2,1.42,44);
                if(k%2==0)comp(5,.30,38,true);
            }else switch(k%5){
                case 0:comp(0,1.25,48);comp(3,.73,43,true);comp(6,.65,41);break;
                case 1:comp(1,1.95,45);comp(7,.32,40,true);break;
                case 2:comp(0,1.83,45);comp(5,.88,46);break;
                case 3:comp(1,.72,46);comp(4,1.72,43);break;
                case 4:comp(0,2.64,47);break;
            }
        }
    }
};

struct Stereo{float left=0,right=0;};
void check(OSStatus status) {
    if(status)throw runtime_error("AudioToolbox "+to_string(status));
}
vector<float> render(Part &part,int length){
    AudioComponentDescription description{kAudioUnitType_MusicDevice,kAudioUnitSubType_DLSSynth,kAudioUnitManufacturer_Apple,0,0};
    AudioUnit unit;
    check(AudioComponentInstanceNew(AudioComponentFindNext(nullptr,&description),&unit));
    AudioStreamBasicDescription format{};
    UInt32 size=sizeof format;
    check(AudioUnitGetProperty(unit,kAudioUnitProperty_StreamFormat,kAudioUnitScope_Output,0,&format,&size));
    if(format.mSampleRate!=sr||format.mChannelsPerFrame!=2||!(format.mFormatFlags&kAudioFormatFlagIsNonInterleaved))
        throw runtime_error("Unexpected DLS output format");
    check(AudioUnitInitialize(unit));
    check(MusicDeviceMIDIEvent(unit,0xc0,part.program,0,0));
    check(MusicDeviceMIDIEvent(unit,0xb0,91,0,0));
    check(MusicDeviceMIDIEvent(unit,0xb0,93,0,0));
    // Prime the synth with the last six seconds, so pedal and note tails wrap.
    constexpr int lead=sr*6, block=128;
    vector<Midi> timeline;
    for(auto e:part.events){
        e.sample+=lead;
        timeline.push_back(e);
        if(e.sample>=length){e.sample-=length;timeline.push_back(e);}
    }
    stable_sort(timeline.begin(),timeline.end());
    vector<float> signal(length);
    float l[block],r[block];
    size_t cursor=0;
    for(int i=0;i<length+lead;i+=block){
        while(cursor<timeline.size() && timeline[cursor].sample<i+block){
            auto &e=timeline[cursor++];
            check(MusicDeviceMIDIEvent(unit,e.op,e.a,e.b,e.sample-i));
        }
        struct {UInt32 count; AudioBuffer buffers[2];} channels{2,{{1,sizeof l,l},{1,sizeof r,r}}};
        AudioTimeStamp clock{};clock.mSampleTime=i;clock.mFlags=kAudioTimeStampSampleTimeValid;
        AudioUnitRenderActionFlags flags=0;
        check(AudioUnitRender(unit,&flags,&clock,0,block,(AudioBufferList*)&channels));
        for(int j=max(lead-i,0);j<block&&i+j<length+lead;j++)signal[i+j-lead]=.5f*(l[j]+r[j]);
    }
    AudioUnitUninitialize(unit);AudioComponentInstanceDispose(unit);
    return signal;
}

// Alternating brush sweeps, taps and a quiet pedal on the backbeat.
vector<float> brushes(const Piece& song,const Band& band){
    vector<float> signal(band.length);
    double low=0,mid=0,high=0;
    int index=0;
    for(size_t k=0;k<song.bars.size()*song.meter;k++){
        double accent=k%song.meter%2?1.:.36;
        double volume=.9+.13*randpm();
        int end=round((k+1)*band.beat*sr);
        while(index<end){
            double t=index/double(sr)-k*band.beat;
            double p=t/band.beat;
            double n=randpm();
            low+=.08*(n-low);
            mid+=.32*(n-mid);
            high+=.68*(n-high);
            double sweep=.36-.23*sin(tau*p+.18);
            double tap=accent*exp(-23*t)+.21*exp(-40*abs(t-.60*band.beat));
            double hat=.73*accent*exp(-17*t)+.18*exp(-30*abs(t-.61*band.beat));
            signal[index++]=(song.name=="june"&&k<4?0:volume)*((mid-low)*(sweep+tap)+(high-mid)*hat+.13*sin(tau*173*t)*tap);
        }
    }
    return signal;
}

void mix(vector<Stereo>& bus,vector<float> signal,double cutoff,double target,double pan){
    double sum=0,lp=0,lp2=0,hp=0;
    double coef=1-exp(-tau*cutoff/sr);
    for(int i=-4096;i<int(signal.size());i++){
        auto &x=signal[(i+signal.size())%signal.size()];
        lp+=coef*(x-lp);
        lp2+=coef*(lp-lp2);
        hp+=.004*(lp2-hp);
        if(i>=0){x=lp2-hp;sum+=x*x;}
    }
    double rms=sqrt(sum/signal.size());
    if(rms<1e-7)throw runtime_error("Empty instrument");
    double gain=target/rms;
    fprintf(stderr,"RMS %.4f, gain %.2f\n",rms,gain);
    for(size_t i=0;i<signal.size();i++){
        bus[i].left+=signal[i]*gain*sqrt(1-pan);
        bus[i].right+=signal[i]*gain*sqrt(1+pan);
    }
}

void master(vector<Stereo>& bus){
    // Mutually staggered, damped early reflections and a soft stereo decay.
    const int N=bus.size();
    vector<Stereo> room(N);
    float side=1;
    for(int delay:{1279,1619,1931,2281,2551,2857,3217,3727}){
        side=-side;
        vector<float> line(delay);
        double reflection=0;
        for(int i=-2*sr;i<N;i++){
            int j=(i+2*sr)%delay, pos=(i+N)%N;
            double in=bus[pos].left+bus[pos].right;
            reflection+=.38*(line[j]-reflection);
            line[j]=in+.72*reflection;
            if(i>=0){
                room[i].left+=reflection*(side>0?.045:.009);
                room[i].right+=reflection*(side<0?.045:.009);
            }
        }
    }
    double peak=0,rms=0;
    for(int i=0;i<N;i++){
        auto &x=bus[i];
        x.left=tanh(1.44*(x.left+room[i].left));
        x.right=tanh(1.44*(x.right+room[i].right));
        peak=max({peak,double(abs(x.left)),double(abs(x.right))});
        rms+=(x.left*x.left+x.right*x.right)*.5;
    }
    double gain=min(.84/peak,.127/sqrt(rms/N));
    fprintf(stderr,"RMS %.2f dBFS, peak %.2f dBFS\n",20*log10(gain*sqrt(rms/N)),20*log10(gain*peak));
    for(auto& x:bus){x.left*=gain;x.right*=gain;}
    fwrite(bus.data(),sizeof(Stereo),N,stdout);
}
int main(int argc,char **argv){
    for(auto song:{velvet,blue,last,june}){
        Band band(song);
        if(argc!=2||song.name!=argv[1])continue;
        fprintf(stderr,"%s, %.3fs\n",argv[1],band.length/double(sr));
        vector<Stereo> bus(band.length);
        mix(bus,render(band.piano,band.length),6100,.046,-.34);
        mix(bus,render(band.bass,band.length),2700,.048,-.015);
        mix(bus,render(band.sax,band.length),song.name=="last"?2230:1650,song.name=="blue"?.035:.046,.22);
        mix(bus,brushes(song,band),11900,song.name=="blue"?.0023:.0047,.41);
        master(bus);
        return 0;
    }
    fprintf(stderr,"Expected velvet, blue, last or june\n");return 1;
}
