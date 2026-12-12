"""겨울 밤 말씀 삽화에 모닥불 옮겨 심기 (2026-12-12).

3:1 가로로 새로 받은 다크 원본(2172×724)에는 모닥불이 없어, 옛 판(git 4b4699dd 의
verse-scene-winter-dark.webp, 1596×520)에서 돌·장작·불꽃을 GrabCut 으로 오려 어린양 왼쪽 눈밭에 얹는다.
<작업 폴더>/orig/verse-scene-winter-dark.webp(옛 판) · <작업 폴더>/new/dark.png(새 원본) 을 읽어
<작업 폴더>/new/dark-fire.png(1600×533) 를 낸다 → cwebp -q 76 -m 6 로 굽는다.
불 밑동은 옛 (1251,428) + (DX,DY). 옮기면 meditation-content.css .mvf-scene 의 translate 도 고칠 것.

  python scripts/plant-verse-scene-fire.py <작업 폴더> -146 12

그 뒤 고리 오른쪽 끝이 비어 보여(옛 그림에선 어린양에 가려 있던 자리) 돌을 하나 더 놓았다. 맨 왼쪽 푸른 돌을 뒤집어 놓은
1·2차(오른쪽 끝·뒤편)는 반려 — 앞줄 오른쪽의 넓적한 갈색 돌을 본떠, 그 바로 오른쪽(장작 끝 아래)에 하나만 둔다.
파일 끝 add_stone 주석 블록(dark-fire.png → dark-fire2.png), 인자 = 중심 x,y,크기 배율,좌우 뒤집기.
"""
import cv2, numpy as np, sys
S=sys.argv[1]
old=cv2.imread(S+'/orig/verse-scene-winter-dark.webp')
new=cv2.imread(S+'/new/dark.png'); new=cv2.resize(new,(1600,533),interpolation=cv2.INTER_AREA)
# 옛 그림에서 모닥불(돌·장작·불꽃) 오려 내기
X0,Y0,X1,Y1=1150,340,1310,495
roi=old[Y0:Y1,X0:X1].copy()
big=cv2.resize(roi,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
mask=np.full(big.shape[:2],cv2.GC_PR_BGD,np.uint8)
h,w=mask.shape
# 확실한 배경: 가장자리 띠 + 어린양(오른쪽)
mask[:,:40]=cv2.GC_BGD; mask[:30,:]=cv2.GC_BGD; mask[-30:,:]=cv2.GC_BGD
lamb=np.array([[540,0],[640,0],[640,620],[600,620],[575,520],[590,420],[560,330],[575,250],[520,170]],np.int32)
cv2.fillPoly(mask,[lamb],cv2.GC_BGD)
# 아마 전경: 돌 고리·장작 타원 / 불꽃 기둥
cv2.ellipse(mask,(345,430),(240,95),0,0,360,cv2.GC_PR_FGD,-1)
cv2.ellipse(mask,(400,290),(75,130),0,0,360,cv2.GC_PR_FGD,-1)
cv2.fillPoly(mask,[lamb],cv2.GC_BGD)
# 확실한 전경: 장작 한가운데·불꽃 속
cv2.ellipse(mask,(370,430),(120,40),0,0,360,cv2.GC_FGD,-1)
cv2.ellipse(mask,(400,310),(30,60),0,0,360,cv2.GC_FGD,-1)
cv2.fillPoly(mask,[lamb],cv2.GC_BGD)
bg=np.zeros((1,65),np.float64); fg=np.zeros((1,65),np.float64)
cv2.grabCut(big,mask,None,bg,fg,8,cv2.GC_INIT_WITH_MASK)
a=np.where((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD),1.0,0.0).astype(np.float32)
a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
a=cv2.GaussianBlur(a,(0,0),3)
a=cv2.resize(a,(roi.shape[1],roi.shape[0]),interpolation=cv2.INTER_AREA)
cv2.imwrite(S+'/new/matte.png',np.hstack([big,cv2.cvtColor((cv2.resize(a,(w,h))*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]))
DX,DY=int(sys.argv[2]),int(sys.argv[3])
out=new.astype(np.float32)
ty,tx=Y0+DY,X0+DX
reg=out[ty:ty+roi.shape[0],tx:tx+roi.shape[1]]
reg[:]=reg*(1-a[...,None])+roi.astype(np.float32)*a[...,None]
out=np.clip(out,0,255).astype(np.uint8)
cv2.imwrite(S+'/new/dark-fire.png',out)
cv2.imwrite(S+'/new/dark-fire-crop.png',cv2.resize(out[250:533,900:1420],None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC))


# ── add_stone: 앞줄 오른쪽에 돌 하나 더 (따로 돌린 스크립트 그대로) ──
#   python add_stone.py <작업 폴더> 1146,468,0.8,1
# import cv2, numpy as np, sys
# S=sys.argv[1]
# im=cv2.imread(S+'/new/dark-fire.png')
# # 앞줄 오른쪽 돌(넓적하고 불빛 받은 갈색 돌)을 본떠 하나 더 — 6배로 키워 윤곽을 딴다(z 좌표 = (x-1010)*6,(y-400)*6)
# X0,Y0,X1,Y1=1096,464,1140,490
# K=6
# big=cv2.resize(im[Y0:Y1,X0:X1],None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
# poly=np.array([(546,472),(558,428),(600,409),(690,410),(746,440),(760,486),(702,517),(600,522),(553,502)],np.float32)
# poly-= np.array([(X0-1010)*K,(Y0-400)*K],np.float32)
# m0=np.zeros(big.shape[:2],np.float32); cv2.fillPoly(m0,[poly.astype(np.int32)],1.0,cv2.LINE_AA)
# m0=cv2.GaussianBlur(m0,(0,0),3)
# out=im.astype(np.float32)
# for a in sys.argv[2:]:
#     cx,cy,sc,flip=a.split(','); cx,cy,sc=int(cx),int(cy),float(sc)
#     b,m=(big[:,::-1],m0[:,::-1]) if flip=='1' else (big,m0)
#     sw,sh=int(round((X1-X0)*sc)),int(round((Y1-Y0)*sc))
#     s=cv2.resize(b,(sw,sh),interpolation=cv2.INTER_AREA).astype(np.float32)
#     m=cv2.resize(m,(sw,sh),interpolation=cv2.INTER_AREA)[...,None]
#     tx,ty=cx-sw//2,cy-sh//2
#     out[ty:ty+sh,tx:tx+sw]=out[ty:ty+sh,tx:tx+sw]*(1-m)+s*m
# out=np.clip(out,0,255).astype(np.uint8)
# cv2.imwrite(S+'/new/dark-fire2.png',out)
# cv2.imwrite(S+'/new/z2.png',cv2.resize(out[400:500,1000:1250],None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC))
