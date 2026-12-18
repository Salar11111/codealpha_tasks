FROM node:20-alpine AS build
WORKDIR /src/CodeAlpha_EcommerceStore/client
COPY CodeAlpha_EcommerceStore/client/package.json CodeAlpha_EcommerceStore/client/package-lock.json ./
RUN npm install
COPY shared /src/shared
COPY CodeAlpha_EcommerceStore/client /src/CodeAlpha_EcommerceStore/client
RUN npm run build

FROM nginx:alpine
COPY --from=build /src/CodeAlpha_EcommerceStore/client/dist /usr/share/nginx/html
COPY CodeAlpha_EcommerceStore/client/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
