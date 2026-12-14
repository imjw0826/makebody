// Orthographic, double-sided triangle renderer for FORM's offline illustrations.
#include <algorithm>
#include <cmath>
#include <cstdint>
using namespace std;
struct Vertex {float x,y,z,nx,ny,nz;};
struct Pixel {uint8_t r,g,b,a;};

extern "C" void raster(int size, float* depth, Pixel* pixels, const Vertex* v,
                       const int* indices, int faces, const float* rgb) {
    for(int t=0;t<faces;t++, indices+=3) {
        auto a=v[indices[0]], b=v[indices[1]], c=v[indices[2]];
        float d=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        if(abs(d)<.0001f) continue;
        int x0=max(0,int(min({a.x,b.x,c.x}))), x1=min(size-1,int(max({a.x,b.x,c.x})));
        int y0=max(0,int(min({a.y,b.y,c.y}))), y1=min(size-1,int(max({a.y,b.y,c.y})));
        for(int y=y0;y<=y1;y++) for(int x=x0;x<=x1;x++) {
            float u=((x-a.x)*(c.y-a.y)-(y-a.y)*(c.x-a.x))/d;
            float w=((y-a.y)*(b.x-a.x)-(x-a.x)*(b.y-a.y))/d;
            float r=1-u-w;
            if(min({u,w,r})<-.0001f) continue;
            int i=y*size+x;
            float z=a.z*r+b.z*u+c.z*w;
            if(depth[i]>=z) continue;
            depth[i]=z;
            float nx=a.nx*r+b.nx*u+c.nx*w, ny=a.ny*r+b.ny*u+c.ny*w, nz=a.nz*r+b.nz*u+c.nz*w;
            float k=copysignf(1.f,nz)/sqrtf(nx*nx+ny*ny+nz*nz+1.e-9f);
            float light=k*(-.48f*nx-.77f*ny+.42f*nz);
            float shade=.81f+.21f*light+.045f*tanhf(8*light);
            float edge=clamp(1.f-abs(nz*k)*3,0.f,1.f);
            float shine=6+12*powf(max(light,0.f),10)+edge*22;
            auto channel=[&](int j){return uint8_t(min(255.f,rgb[j]*shade+shine));};
            pixels[i]={channel(0),channel(1),channel(2),255};
        }
    }
}

// Ink the contour, with a soft narrow shadow where surfaces overlap.
extern "C" void finish(int size, float* depth, Pixel* pixels, float scale) {
    for(int y=10;y<size-10;y++) for(int x=10;x<size-10;x++){
        int i=y*size+x;
        if(!pixels[i].a) continue;
        int occlusion=0;
        bool edge=false;
        for(int step : {-1,1,-size,size}) {
            edge |= depth[i]-depth[i+2*step]>scale*2;
            occlusion += depth[i+9*step]-depth[i]>scale*2;
        }
        float factor=edge?.48f:1.f-.085f*occlusion;
        pixels[i].r*=factor; pixels[i].g*=factor; pixels[i].b*=factor;
    }
}
